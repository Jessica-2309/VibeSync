import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { env } from "@/config/env";
import { ApiError } from "@/lib/api/handler";

const REQUESTS_PER_WINDOW = 10;
const WINDOW = "1 m";
const WINDOW_MS = 60_000;
const BACKEND_TIMEOUT_MS = 2_000;

let limiter: Ratelimit | undefined;
const developmentRequests = new Map<string, number[]>();

export function isRateLimitConfigured(): boolean {
  return Boolean(
    env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN,
  );
}

export function getRateLimitStatus():
  | "configured"
  | "development-fallback"
  | "unavailable" {
  if (isRateLimitConfigured()) return "configured";
  return process.env.NODE_ENV === "development"
    ? "development-fallback"
    : "unavailable";
}

function getLimiter(): Ratelimit {
  const { UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN } = env;
  if (!isRateLimitConfigured()) {
    throw new ApiError(
      503,
      "RATE_LIMITER_UNAVAILABLE",
      "The recommendation rate limiter is not configured.",
    );
  }

  if (!limiter) {
    limiter = new Ratelimit({
      redis: new Redis({
        url: UPSTASH_REDIS_REST_URL,
        token: UPSTASH_REDIS_REST_TOKEN,
      }),
      limiter: Ratelimit.slidingWindow(REQUESTS_PER_WINDOW, WINDOW),
      prefix: "vibesync:recommendations:v1",
      timeout: BACKEND_TIMEOUT_MS,
    });
  }

  return limiter;
}

function enforceDevelopmentRateLimit(userId: string): void {
  const now = Date.now();
  const recent = (developmentRequests.get(userId) ?? []).filter(
    (timestamp) => now - timestamp < WINDOW_MS,
  );
  const headers = {
    "ratelimit-limit": String(REQUESTS_PER_WINDOW),
    "ratelimit-remaining": String(
      Math.max(0, REQUESTS_PER_WINDOW - recent.length - 1),
    ),
    "ratelimit-reset": String(
      Math.ceil(((recent[0] ?? now) + WINDOW_MS) / 1000),
    ),
  };

  if (recent.length >= REQUESTS_PER_WINDOW) {
    const retryAfter = Math.max(
      1,
      Math.ceil(((recent[0] ?? now) + WINDOW_MS - now) / 1000),
    );
    throw new ApiError(
      429,
      "RATE_LIMITED",
      "Too many recommendation requests. Try again shortly.",
      { retryAfterSeconds: retryAfter },
      { ...headers, "retry-after": String(retryAfter) },
    );
  }

  recent.push(now);
  developmentRequests.set(userId, recent);
}

export async function enforceRecommendationRateLimit(
  userId: string,
): Promise<void> {
  if (!userId.trim()) {
    throw new ApiError(
      401,
      "AUTHENTICATION_REQUIRED",
      "Sign in to request recommendations.",
    );
  }

  if (!isRateLimitConfigured()) {
    if (process.env.NODE_ENV === "development") {
      enforceDevelopmentRateLimit(userId);
      return;
    }
    throw new ApiError(
      503,
      "RATE_LIMITER_UNAVAILABLE",
      "The recommendation rate limiter is not configured.",
    );
  }

  let result: Awaited<ReturnType<Ratelimit["limit"]>>;
  try {
    result = await getLimiter().limit(userId);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    console.error(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        level: "error",
        event: "api.rate_limit.backend_failed",
        errorName: error instanceof Error ? error.name : "UnknownError",
      }),
    );
    throw new ApiError(
      503,
      "RATE_LIMITER_UNAVAILABLE",
      "The recommendation rate limiter is temporarily unavailable.",
    );
  }

  if (result.reason === "timeout") {
    throw new ApiError(
      503,
      "RATE_LIMITER_UNAVAILABLE",
      "The recommendation rate limiter timed out.",
    );
  }

  const headers = {
    "ratelimit-limit": String(result.limit),
    "ratelimit-remaining": String(result.remaining),
    "ratelimit-reset": String(Math.ceil(result.reset / 1000)),
  };
  if (!result.success) {
    const retryAfter = Math.max(
      1,
      Math.ceil((result.reset - Date.now()) / 1000),
    );
    throw new ApiError(
      429,
      "RATE_LIMITED",
      "Too many recommendation requests. Try again shortly.",
      { retryAfterSeconds: retryAfter },
      { ...headers, "retry-after": String(retryAfter) },
    );
  }
}
