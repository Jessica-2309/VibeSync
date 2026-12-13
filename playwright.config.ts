import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.E2E_PORT ?? 3100);
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${port}`;
const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const chromiumExecutable = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
const openAiConfigured = Boolean(testDatabaseUrl && process.env.OPENAI_API_KEY);

function postgresDatabaseIdentity(connectionString: string): string | null {
  try {
    const url = new URL(connectionString);
    const host = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
      ? "local"
      : url.hostname.toLowerCase();
    return `${host}:${url.port || "5432"}${url.pathname}`;
  } catch {
    return null;
  }
}

if (testDatabaseUrl) {
  const testBaseUrl = new URL(baseURL);
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(testBaseUrl.hostname) ||
    testBaseUrl.port !== String(port)
  ) {
    throw new Error(
      "Database-backed E2E tests must target the local Playwright server.",
    );
  }
  const testDatabaseIdentity = postgresDatabaseIdentity(testDatabaseUrl);
  const applicationDatabaseIdentity = process.env.DATABASE_URL
    ? postgresDatabaseIdentity(process.env.DATABASE_URL)
    : null;
  if (
    testDatabaseIdentity &&
    testDatabaseIdentity === applicationDatabaseIdentity
  ) {
    throw new Error(
      "TEST_DATABASE_URL must point to a database separate from DATABASE_URL.",
    );
  }
}

export default defineConfig({
  testDir: "./e2e",
  outputDir: "test-results",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        ...(chromiumExecutable
          ? { launchOptions: { executablePath: chromiumExecutable } }
          : {}),
      },
    },
  ],
  webServer: {
    command: `npm run dev -- --hostname localhost --port ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI && !testDatabaseUrl,
    timeout: 120_000,
    env: {
      EMBEDDING_PROVIDER: openAiConfigured ? "openai" : "local-lexical",
      MOOD_INTERPRETATION_PROVIDER: openAiConfigured
        ? "openai"
        : "deterministic",
      ...(testDatabaseUrl ? { DATABASE_URL: testDatabaseUrl } : {}),
    },
  },
});
