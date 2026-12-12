import "dotenv/config";
import { getDatabaseClient } from "@/lib/db/client";
import { BatchEmbeddingService } from "@/services/embeddings/batch-embedding-service";
import { getEmbeddingService } from "@/services/embeddings/embedding-service-factory";

async function main() {
  const db = getDatabaseClient();
  try {
    const result = await new BatchEmbeddingService(
      getEmbeddingService(),
    ).generateAll();
    console.log("Embedding generation result:", result);
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Embedding generation failed:", error);
  process.exitCode = 1;
});
