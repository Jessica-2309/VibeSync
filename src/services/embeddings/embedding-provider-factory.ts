import { TransformersEmbeddingProvider } from "@/services/embeddings/transformers-embedding-provider";
import type { EmbeddingProvider } from "@/services/embeddings/embedding-provider";

export function createEmbeddingProvider(): EmbeddingProvider {
  return new TransformersEmbeddingProvider();
}
