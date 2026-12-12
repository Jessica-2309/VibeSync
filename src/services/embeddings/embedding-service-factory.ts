import { EmbeddingService } from "@/services/embeddings/embedding-service";
import { createEmbeddingProvider } from "@/services/embeddings/embedding-provider-factory";

let embeddingService: EmbeddingService | undefined;

export function getEmbeddingService(): EmbeddingService {
  if (!embeddingService) {
    embeddingService = new EmbeddingService(createEmbeddingProvider());
  }
  return embeddingService;
}
