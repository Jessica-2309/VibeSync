import { handleApiRequest } from "@/lib/api/handler";
import {
  authConfigurationReady,
  isLocalDevelopmentAuthEnabled,
} from "@/lib/auth";
import { getRateLimitStatus } from "@/lib/api/rate-limit";
import { getEmbeddingProviderHealth } from "@/services/embeddings/embedding-health-service";
import { inspectDatabaseHealth } from "@/services/database-health-service";

export async function GET(request: Request) {
  return handleApiRequest(request, async () => {
    const embeddingProvider = getEmbeddingProviderHealth();
    const authentication = {
      status: isLocalDevelopmentAuthEnabled()
        ? "development-fallback"
        : authConfigurationReady
          ? "configured"
          : "unavailable",
    } as const;
    const rateLimiter = {
      status: getRateLimitStatus(),
    } as const;
    let database:
      | { status: "ok"; databaseName: string }
      | { status: "unavailable"; databaseName: null } = {
      status: "unavailable",
      databaseName: null,
    };
    let pgvector:
      | { status: "ok"; version: string }
      | { status: "missing" | "unavailable"; version: null } = {
      status: "unavailable",
      version: null,
    };

    try {
      const result = await inspectDatabaseHealth();
      database = { status: "ok", databaseName: result.databaseName };
      pgvector = result.pgvectorVersion
        ? { status: "ok", version: result.pgvectorVersion }
        : { status: "missing", version: null };
    } catch {
      database = { status: "unavailable", databaseName: null };
    }

    const infrastructureAvailable =
      database.status === "ok" && pgvector.status === "ok";
    const providerAvailable = embeddingProvider.status !== "unconfigured";
    const securityAvailable =
      authentication.status !== "unavailable" &&
      rateLimiter.status !== "unavailable";
    const developmentFallback =
      authentication.status === "development-fallback" ||
      rateLimiter.status === "development-fallback";
    const status =
      infrastructureAvailable && providerAvailable && securityAvailable
        ? embeddingProvider.status === "fallback" || developmentFallback
          ? "degraded"
          : "ok"
        : "unhealthy";

    return {
      data: {
        status,
        checks: {
          application: { status: "ok" },
          database,
          pgvector,
          embeddingProvider,
          authentication,
          rateLimiter,
        },
      },
      status:
        infrastructureAvailable && providerAvailable && securityAvailable
          ? 200
          : 503,
    };
  });
}
