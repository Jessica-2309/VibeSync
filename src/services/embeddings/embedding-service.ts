import { EMBEDDING_DIMENSIONS } from "@/constants/embedding";
import type { EmbeddingProvider } from "@/services/embeddings/embedding-provider";
import type { QueryEmbedding } from "@/types/embedding";
import { serializeEmbedding } from "@/lib/vector";

export class EmbeddingService {
  constructor(private readonly provider: EmbeddingProvider) {
    if (provider.dimensions !== EMBEDDING_DIMENSIONS) {
      throw new RangeError(
        `Embedding provider "${provider.model}" returns ${provider.dimensions} dimensions; the database requires ${EMBEDDING_DIMENSIONS}.`,
      );
    }
    if (!provider.model.trim()) {
      throw new Error("Embedding provider must declare a model identifier.");
    }
  }

  get model(): string {
    return this.provider.model;
  }

  get dimensions(): number {
    return this.provider.dimensions;
  }

  get isSemantic(): boolean {
    return this.provider.isSemantic;
  }

  async embedTexts(
    texts: readonly string[],
    options?: { signal?: AbortSignal },
  ): Promise<number[][]> {
    if (texts.length === 0) {
      return [];
    }
    if (texts.some((text) => !text.trim())) {
      throw new Error("Embedding inputs must not be empty.");
    }

    const vectors = await this.provider.embed(texts, options);
    if (vectors.length !== texts.length) {
      throw new Error(
        `Embedding provider returned ${vectors.length} vectors for ${texts.length} inputs.`,
      );
    }

    for (const [index, vector] of vectors.entries()) {
      try {
        serializeEmbedding(vector);
      } catch (error) {
        throw new Error(`Invalid embedding vector at response index ${index}.`, {
          cause: error,
        });
      }
    }

    return vectors;
  }

  async embedQuery(
    text: string,
    options?: { signal?: AbortSignal },
  ): Promise<QueryEmbedding> {
    const [vector] = await this.embedTexts([text], options);
    if (!vector) {
      throw new Error("Embedding provider returned no vector for the query.");
    }

    return {
      vector,
      model: this.model,
      dimensions: this.dimensions,
      semantic: this.isSemantic,
    };
  }
}
