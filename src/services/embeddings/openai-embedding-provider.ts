import OpenAI from "openai";
import { embeddingConfig } from "@/config/embedding";
import type { EmbeddingProvider } from "@/services/embeddings/embedding-provider";

export class OpenAIEmbeddingProvider implements EmbeddingProvider {
  readonly model = embeddingConfig.model;
  readonly dimensions = embeddingConfig.dimensions;
  readonly isSemantic = true;
  private readonly client: OpenAI;

  constructor(apiKey: string) {
    this.client = new OpenAI({
      apiKey,
      maxRetries: embeddingConfig.maxApiRetries,
      timeout: embeddingConfig.apiTimeoutMs,
    });
  }

  async embed(
    texts: readonly string[],
    options?: { signal?: AbortSignal },
  ): Promise<number[][]> {
    if (texts.length === 0) {
      return [];
    }

    const response = await this.client.embeddings.create({
      model: this.model,
      dimensions: this.dimensions,
      input: [...texts],
      encoding_format: "float",
    }, { signal: options?.signal });

    return [...response.data]
      .sort((left, right) => left.index - right.index)
      .map((item) => item.embedding);
  }
}
