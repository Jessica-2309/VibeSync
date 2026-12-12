import { EMBEDDING_DIMENSIONS } from "@/constants/embedding";

export function serializeEmbedding(embedding: readonly number[]): string {
  if (embedding.length !== EMBEDDING_DIMENSIONS) {
    throw new RangeError(
      `Expected an embedding with ${EMBEDDING_DIMENSIONS} dimensions.`,
    );
  }

  if (!embedding.every(Number.isFinite)) {
    throw new TypeError("Embedding values must all be finite numbers.");
  }

  return `[${embedding.join(",")}]`;
}
