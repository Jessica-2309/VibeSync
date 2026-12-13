import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { APIError } from "openai";
import {
  ApiError,
  handleApiRequest,
  readJsonBody,
  type ApiResult,
} from "@/lib/api/handler";
import {
  enforceRecommendationRateLimit,
  getRateLimitStatus,
} from "@/lib/api/rate-limit";
import { env } from "@/config/env";
import { EmbeddingProviderConfigurationError } from "@/services/embeddings/embedding-provider-factory";

function setNodeEnv(value: string | undefined): void {
  if (value === undefined) Reflect.deleteProperty(process.env, "NODE_ENV");
  else Reflect.set(process.env, "NODE_ENV", value);
}

test("production rate limiting fails closed when shared credentials are missing", async () => {
  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;
  const nodeEnv = process.env.NODE_ENV;
  setNodeEnv("production");
  env.UPSTASH_REDIS_REST_URL = undefined;
  env.UPSTASH_REDIS_REST_TOKEN = undefined;
  try {
    await assert.rejects(
      enforceRecommendationRateLimit("verified-user-id"),
      (error: unknown) =>
        error instanceof ApiError &&
        error.status === 503 &&
        error.code === "RATE_LIMITER_UNAVAILABLE",
    );
  } finally {
    env.UPSTASH_REDIS_REST_URL = url;
    env.UPSTASH_REDIS_REST_TOKEN = token;
    setNodeEnv(nodeEnv);
  }
});

test("development rate limiter uses its process-local fallback without Upstash", async () => {
  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;
  const nodeEnv = process.env.NODE_ENV;
  setNodeEnv("development");
  env.UPSTASH_REDIS_REST_URL = undefined;
  env.UPSTASH_REDIS_REST_TOKEN = undefined;
  try {
    assert.equal(getRateLimitStatus(), "development-fallback");
    const userId = `local-test-${randomUUID()}`;
    for (let request = 0; request < 10; request += 1) {
      await enforceRecommendationRateLimit(userId);
    }
    await assert.rejects(
      enforceRecommendationRateLimit(userId),
      (error: unknown) =>
        error instanceof ApiError &&
        error.status === 429 &&
        error.code === "RATE_LIMITED",
    );
  } finally {
    env.UPSTASH_REDIS_REST_URL = url;
    env.UPSTASH_REDIS_REST_TOKEN = token;
    setNodeEnv(nodeEnv);
  }
});

test("shared rate limiter rejects an absent authenticated identity", async () => {
  await assert.rejects(
    enforceRecommendationRateLimit("  "),
    (error: unknown) =>
      error instanceof ApiError &&
      error.status === 401 &&
      error.code === "AUTHENTICATION_REQUIRED",
  );
});

test("central handler returns a consistent error envelope and request id", async () => {
  const response = await handleApiRequest(
    new Request("http://localhost/api/tracks"),
    async () => {
      throw new ApiError(400, "INVALID_QUERY", "Query is invalid.");
    },
  );
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(response.headers.get("x-request-id"), body.requestId);
  assert.equal(body.error.code, "INVALID_QUERY");
  assert.equal(body.error.message, "Query is invalid.");
});

test("central handler exposes missing embedding configuration without leaking internals", async () => {
  const response = await handleApiRequest(
    new Request("http://localhost/api/recommendations", { method: "POST" }),
    async () => {
      throw new EmbeddingProviderConfigurationError(
        "OPENAI_API_KEY is required for the OpenAI embedding provider.",
      );
    },
  );
  const body = await response.json();

  assert.equal(response.status, 503);
  assert.equal(body.error.code, "EMBEDDING_PROVIDER_UNAVAILABLE");
  assert.match(body.error.message, /OPENAI_API_KEY/);
});

test("central handler surfaces OpenAI quota failures without exposing provider messages", async () => {
  const error = new APIError(
    429,
    { type: "insufficient_quota", code: "credit_balance_exhausted" },
    "provider response must not be exposed",
    new Headers(),
  );
  const response = await handleApiRequest(
    new Request("http://localhost/api/recommendations", { method: "POST" }),
    async () => {
      throw error;
    },
  );
  const body = await response.json();

  assert.equal(response.status, 503);
  assert.equal(body.error.code, "OPENAI_QUOTA_OR_RATE_LIMIT");
  assert.match(body.error.message, /Check OpenAI billing/);
  assert.doesNotMatch(JSON.stringify(body), /provider response must not be exposed/);
});

test("request timeout returns 504 and aborts in-flight work", async () => {
  let observedAbort = false;
  const response = await handleApiRequest(
    new Request("http://localhost/api/recommendations"),
    async ({ signal }) =>
      new Promise<ApiResult<string>>((resolve) => {
        signal.addEventListener("abort", () => {
          observedAbort = true;
        });
        setTimeout(() => resolve({ data: "late" }), 50);
      }),
    { timeoutMs: 5 },
  );
  const body = await response.json();

  assert.equal(response.status, 504);
  assert.equal(body.error.code, "REQUEST_TIMEOUT");
  assert.equal(observedAbort, true);
});

test("JSON body parser rejects malformed and oversized payloads", async () => {
  await assert.rejects(
    readJsonBody(new Request("http://localhost/api", { method: "POST", body: "{" })),
    (error: unknown) =>
      error instanceof ApiError &&
      error.status === 400 &&
      error.code === "INVALID_JSON",
  );
  await assert.rejects(
    readJsonBody(
      new Request("http://localhost/api", {
        method: "POST",
        body: "x".repeat(65 * 1024),
      }),
    ),
    (error: unknown) =>
      error instanceof ApiError &&
      error.status === 413 &&
      error.code === "PAYLOAD_TOO_LARGE",
  );
});
