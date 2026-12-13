import {
  EMBEDDING_DIMENSIONS,
  EMBEDDING_MODEL,
} from "@/constants/embedding";

export const embeddingConfig = {
  model: EMBEDDING_MODEL,
  dimensions: EMBEDDING_DIMENSIONS,
  batchSize: 64,
  dtype: "q8",
} as const;
