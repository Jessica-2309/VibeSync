import { embeddingConfig } from "@/config/embedding";

export type EmbeddingProviderHealth = {
  status: "configured";
  provider: "transformers.js";
  model: string;
  dimensions: number;
  semantic: true;
};

export function getEmbeddingProviderHealth(): EmbeddingProviderHealth {
  return {
    status: "configured",
    provider: "transformers.js",
    model: embeddingConfig.model,
    dimensions: embeddingConfig.dimensions,
    semantic: true,
  };
}
