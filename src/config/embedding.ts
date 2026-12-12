import {
  EMBEDDING_DIMENSIONS,
  EMBEDDING_MODEL,
} from "@/constants/embedding";

export const embeddingConfig = {
  model: EMBEDDING_MODEL,
  dimensions: EMBEDDING_DIMENSIONS,
  batchSize: 64,
  maxApiRetries: 5,
  apiTimeoutMs: 60_000,
  localLexicalModel: "vibesync-local-lexical-v1",
} as const;
