import { embeddingConfig } from "@/config/embedding";
import type { EmbeddingProvider } from "@/services/embeddings/embedding-provider";

function hashFeature(feature: string): number {
  let hash = 2166136261;
  for (const character of feature) {
    hash ^= character.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % embeddingConfig.dimensions;
}

function lexicalVector(text: string): number[] {
  const vector = new Array<number>(embeddingConfig.dimensions).fill(0);
  const tokens = text
    .normalize("NFKC")
    .toLowerCase()
    .match(/[\p{L}\p{N}]+/gu);

  if (!tokens?.length) {
    throw new Error("Cannot create a lexical fallback vector from empty text.");
  }

  for (const token of tokens) {
    vector[hashFeature(`word:${token}`)] += 1;
  }
  for (let index = 0; index < tokens.length - 1; index += 1) {
    vector[hashFeature(`pair:${tokens[index]} ${tokens[index + 1]}`)] += 1.5;
  }

  const magnitude = Math.sqrt(
    vector.reduce((sum, value) => sum + value * value, 0),
  );
  return vector.map((value) => value / magnitude);
}

export class LocalLexicalEmbeddingProvider implements EmbeddingProvider {
  readonly model = embeddingConfig.localLexicalModel;
  readonly dimensions = embeddingConfig.dimensions;
  readonly isSemantic = false;

  async embed(texts: readonly string[]): Promise<number[][]> {
    return texts.map(lexicalVector);
  }
}
