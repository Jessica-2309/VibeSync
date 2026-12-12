export interface EmbeddingProvider {
  readonly model: string;
  readonly dimensions: number;
  readonly isSemantic: boolean;
  embed(
    texts: readonly string[],
    options?: { signal?: AbortSignal },
  ): Promise<number[][]>;
}
