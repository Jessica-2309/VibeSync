import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { APIError } from "openai";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { DatabaseConfigurationError } from "@/lib/db/client";
import { summarizeError } from "@/lib/error-summary";
import { EmbeddingProviderConfigurationError } from "@/services/embeddings/embedding-provider-factory";
import { MoodInputValidationError } from "@/services/mood/mood-interpretation-service";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
    readonly headers?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export type ApiRequestContext = {
  requestId: string;
  signal: AbortSignal;
};

export type ApiResult<T> = {
  data: T;
  status?: number;
  meta?: unknown;
  headers?: Record<string, string>;
};

type ApiHandlerOptions = {
  timeoutMs?: number;
};

const DEFAULT_TIMEOUT_MS = 15_000;

function requestIdFor(request: Request): string {
  const supplied = z.string().uuid().safeParse(request.headers.get("x-request-id"));
  return supplied.success ? supplied.data : randomUUID();
}

function responseHeaders(
  requestId: string,
  additional?: Record<string, string>,
): Headers {
  const headers = new Headers(additional);
  headers.set("x-request-id", requestId);
  return headers;
}

function asApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }
  if (error instanceof MoodInputValidationError) {
    return new ApiError(400, "INVALID_MOOD_QUERY", error.message, error.issues);
  }
  if (error instanceof DatabaseConfigurationError) {
    return new ApiError(503, "DATABASE_UNAVAILABLE", "Database is not configured.");
  }
  if (error instanceof EmbeddingProviderConfigurationError) {
    return new ApiError(
      503,
      "EMBEDDING_PROVIDER_UNAVAILABLE",
      error.message,
    );
  }
  if (error instanceof APIError) {
    if (error.status === 401 || error.status === 403) {
      return new ApiError(
        503,
        "OPENAI_AUTHENTICATION_FAILED",
        "OpenAI credentials are invalid or lack permission for this request.",
      );
    }
    if (error.status === 429) {
      return new ApiError(
        503,
        "OPENAI_QUOTA_OR_RATE_LIMIT",
        "OpenAI quota or rate limits are currently preventing recommendations. Check OpenAI billing and rate limits.",
      );
    }
    if (error.status === undefined || error.status >= 500) {
      return new ApiError(
        503,
        "OPENAI_UNAVAILABLE",
        "OpenAI is temporarily unavailable. Please try again.",
      );
    }
    return new ApiError(
      502,
      "OPENAI_REQUEST_REJECTED",
      "OpenAI rejected the request. Check the configured model and API settings.",
    );
  }
  if (error instanceof z.ZodError) {
    return new ApiError(400, "VALIDATION_ERROR", "Request validation failed.", error.issues);
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return new ApiError(409, "CONFLICT", "The requested record conflicts with existing data.");
    }
    if (error.code === "P2003") {
      return new ApiError(404, "RELATED_RECORD_NOT_FOUND", "A related record was not found.");
    }
    if (error.code === "P2025") {
      return new ApiError(404, "NOT_FOUND", "The requested record was not found.");
    }
    if (error.code === "P2024") {
      return new ApiError(503, "DATABASE_UNAVAILABLE", "Database capacity is temporarily unavailable.");
    }
    if (error.code === "P2021" || error.code === "P2022") {
      return new ApiError(
        503,
        "DATABASE_SCHEMA_UNAVAILABLE",
        "Database migrations are missing or out of date. Run npm run db:migrate.",
      );
    }
  }
  if (error instanceof Prisma.PrismaClientInitializationError) {
    return new ApiError(503, "DATABASE_UNAVAILABLE", "Database is temporarily unavailable.");
  }
  if (error instanceof Error && error.name === "AbortError") {
    return new ApiError(504, "REQUEST_TIMEOUT", "The request timed out.");
  }
  return new ApiError(500, "INTERNAL_ERROR", "An unexpected error occurred.");
}

function logApiEvent(
  level: "info" | "warn" | "error",
  event: string,
  request: Request,
  requestId: string,
  status: number,
  durationMs: number,
  error?: ApiError,
): void {
  const record = {
    timestamp: new Date().toISOString(),
    level,
    event,
    requestId,
    method: request.method,
    path: new URL(request.url).pathname,
    status,
    durationMs,
    ...(error ? { errorCode: error.code } : {}),
  };
  console[level](JSON.stringify(record));
}

export async function handleApiRequest<T>(
  request: Request,
  handler: (context: ApiRequestContext) => Promise<ApiResult<T>>,
  options: ApiHandlerOptions = {},
): Promise<NextResponse> {
  const requestId = requestIdFor(request);
  const startedAt = Date.now();
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  let timedOut = false;
  let rejectAbort: ((reason: ApiError) => void) | undefined;

  const abortPromise = new Promise<never>((_, reject) => {
    rejectAbort = reject;
  });
  const onRequestAbort = () => {
    controller.abort(request.signal.reason);
    rejectAbort?.(
      new ApiError(408, "REQUEST_ABORTED", "The request was cancelled."),
    );
  };
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
    rejectAbort?.(
      new ApiError(504, "REQUEST_TIMEOUT", "The request timed out."),
    );
  }, timeoutMs);

  request.signal.addEventListener("abort", onRequestAbort, { once: true });

  try {
    if (request.signal.aborted) {
      throw new ApiError(408, "REQUEST_ABORTED", "The request was cancelled.");
    }
    const result = await Promise.race([
      handler({ requestId, signal: controller.signal }),
      abortPromise,
    ]);
    const status = result.status ?? 200;
    logApiEvent(
      status >= 500 ? "error" : status >= 400 ? "warn" : "info",
      "api.request.completed",
      request,
      requestId,
      status,
      Date.now() - startedAt,
    );
    return NextResponse.json(
      {
        data: result.data,
        ...(result.meta === undefined ? {} : { meta: result.meta }),
        requestId,
      },
      {
        status,
        headers: responseHeaders(requestId, result.headers),
      },
    );
  } catch (caught) {
    const error = asApiError(caught);
    const status = timedOut ? 504 : error.status;
    if (caught instanceof APIError) {
      console.warn(`[api] Upstream provider request failed: ${summarizeError(caught)}`);
    }
    logApiEvent(
      status >= 500 ? "error" : "warn",
      "api.request.failed",
      request,
      requestId,
      status,
      Date.now() - startedAt,
      error,
    );
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details === undefined ? {} : { details: error.details }),
        },
        requestId,
      },
      {
        status,
        headers: responseHeaders(requestId, error.headers),
      },
    );
  } finally {
    clearTimeout(timeout);
    request.signal.removeEventListener("abort", onRequestAbort);
  }
}

export async function readJsonBody(request: Request): Promise<unknown> {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > 64 * 1024) {
    throw new ApiError(413, "PAYLOAD_TOO_LARGE", "Request body exceeds 64 KB.");
  }

  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > 64 * 1024) {
    throw new ApiError(413, "PAYLOAD_TOO_LARGE", "Request body exceeds 64 KB.");
  }

  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }
}
