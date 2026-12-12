import assert from "node:assert/strict";
import test from "node:test";
import {
  ApiError,
  handleApiRequest,
  readJsonBody,
  type ApiResult,
} from "@/lib/api/handler";
import { enforceRecommendationRateLimit } from "@/lib/api/rate-limit";

test("rate limits expensive recommendation requests by client window", () => {
  const clientIp = `192.0.2.${Math.floor(Math.random() * 200) + 1}`;
  const request = new Request("http://localhost/api/recommendations", {
    method: "POST",
    headers: { "x-forwarded-for": clientIp },
  });

  for (let count = 0; count < 10; count += 1) {
    assert.doesNotThrow(() => enforceRecommendationRateLimit(request));
  }
  assert.throws(
    () => enforceRecommendationRateLimit(request),
    (error: unknown) =>
      error instanceof ApiError &&
      error.status === 429 &&
      error.code === "RATE_LIMITED",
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
