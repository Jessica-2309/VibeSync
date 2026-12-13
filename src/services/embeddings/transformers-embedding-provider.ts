import {
  pipeline,
  type FeatureExtractionPipeline,
} from "@huggingface/transformers";
import { embeddingConfig } from "@/config/embedding";
import type { EmbeddingProvider } from "@/services/embeddings/embedding-provider";

let extractorPromise: Promise<FeatureExtractionPipeline> | undefined;

function getExtractor(): Promise<FeatureExtractionPipeline> {
  extractorPromise ??= pipeline(
    "feature-extraction",
    embeddingConfig.model,
    { dtype: embeddingConfig.dtype },
  );
  return extractorPromise;
}

export class TransformersEmbeddingProvider implements EmbeddingProvider {
  readonly model = embeddingConfig.model;
  readonly dimensions = embeddingConfig.dimensions;
  readonly isSemantic = true;

  async embed(
    texts: readonly string[],
    options?: { signal?: AbortSignal },
  ): Promise<number[][]> {
    options?.signal?.throwIfAborted();
    const extractor = await getExtractor();
    options?.signal?.throwIfAborted();

    const output = await extractor([...texts], {
      pooling: "mean",
      normalize: true,
    });
    options?.signal?.throwIfAborted();
    const vectors = output.tolist();

    if (!Array.isArray(vectors) || vectors.length !== texts.length) {
      throw new Error(
        `Transformers.js returned ${Array.isArray(vectors) ? vectors.length : "an invalid number of"} vectors for ${texts.length} inputs.`,
      );
    }

    return vectors.map((vector, index) => {
      if (!Array.isArray(vector) || vector.length !== this.dimensions) {
        throw new Error(
          `Transformers.js returned an invalid ${this.model} vector at response index ${index}.`,
        );
      }
      return vector;
    });
  }
}
