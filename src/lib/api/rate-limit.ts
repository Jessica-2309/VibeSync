import { ApiError } from "@/lib/api/handler";

type RateLimitWindow = {
  count: number;
  resetsAt: number;
};

const windows = new Map<string, RateLimitWindow>();
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 10;
const MAX_CLIENT_WINDOWS = 10_000;

function clientKey(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const forwardedAddress = forwardedFor?.split(",")[0]?.trim();
  return (
    forwardedAddress ||
    request.headers.get("x-real-ip")?.trim() ||
    "anonymous"
  );
}

export function enforceRecommendationRateLimit(request: Request): void {
  const now = Date.now();
  if (windows.size > 10_000) {
    for (const [key, window] of windows) {
      if (window.resetsAt <= now) {
        windows.delete(key);
      }
    }
  }

  const key = clientKey(request);
  const current = windows.get(key);
  if (!current && windows.size >= MAX_CLIENT_WINDOWS) {
    throw new ApiError(
      503,
      "RATE_LIMITER_CAPACITY",
      "Recommendation service is temporarily busy.",
      undefined,
      { "retry-after": "60" },
    );
  }
  const window =
    current && current.resetsAt > now
      ? current
      : { count: 0, resetsAt: now + WINDOW_MS };

  if (window.count >= MAX_REQUESTS_PER_WINDOW) {
    const retryAfter = Math.max(1, Math.ceil((window.resetsAt - now) / 1000));
    throw new ApiError(
      429,
      "RATE_LIMITED",
      "Too many recommendation requests. Try again shortly.",
      { retryAfterSeconds: retryAfter },
      {
        "retry-after": String(retryAfter),
        "ratelimit-limit": String(MAX_REQUESTS_PER_WINDOW),
        "ratelimit-remaining": "0",
      },
    );
  }

  window.count += 1;
  windows.set(key, window);
}
