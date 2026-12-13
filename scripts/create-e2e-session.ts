import "dotenv/config";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const sessionToken = process.env.VIBESYNC_E2E_SESSION_TOKEN;
if (!testDatabaseUrl || !sessionToken) {
  throw new Error(
    "Set TEST_DATABASE_URL and VIBESYNC_E2E_SESSION_TOKEN before creating an E2E session.",
  );
}
if (sessionToken.length < 32) {
  throw new Error("VIBESYNC_E2E_SESSION_TOKEN must contain at least 32 characters.");
}

if (process.env.DATABASE_URL) {
  const identity = (value: string) => {
    const url = new URL(value);
    const host = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
      ? "local"
      : url.hostname.toLowerCase();
    return `${host}:${url.port || "5432"}${url.pathname}`;
  };
  if (identity(testDatabaseUrl) === identity(process.env.DATABASE_URL)) {
    throw new Error(
      "TEST_DATABASE_URL must be separate from DATABASE_URL before creating E2E sessions.",
    );
  }
}

if (
  !process.env.AUTH_SECRET ||
  process.env.AUTH_SECRET.length < 32 ||
  !process.env.AUTH_OIDC_ISSUER ||
  !process.env.AUTH_OIDC_CLIENT_ID ||
  !process.env.AUTH_OIDC_CLIENT_SECRET ||
  !process.env.UPSTASH_REDIS_REST_URL ||
  !process.env.UPSTASH_REDIS_REST_TOKEN ||
  !process.env.OPENAI_API_KEY
) {
  throw new Error(
    "A full E2E session requires Auth.js OIDC, Upstash, and OpenAI configuration.",
  );
}

process.env.DATABASE_URL = testDatabaseUrl;

const { getDatabaseClient } = await import("@/lib/db/client");
const database = getDatabaseClient();
const email =
  process.env.VIBESYNC_E2E_EMAIL ?? "vibesync-e2e@localhost.invalid";
const user = await database.user.upsert({
  where: { email },
  create: { email, name: "VibeSync E2E User" },
  update: {},
});
const session = await database.session.upsert({
  where: { sessionToken },
  create: {
    sessionToken,
    userId: user.id,
    expires: new Date(Date.now() + 60 * 60 * 1000),
  },
  update: {
    userId: user.id,
    expires: new Date(Date.now() + 60 * 60 * 1000),
  },
});

console.log(
  JSON.stringify(
    {
      userId: user.id,
      email,
      sessionExpiresAt: session.expires.toISOString(),
      sessionTokenConfigured: true,
    },
    null,
    2,
  ),
);
await database.$disconnect();
