import { env } from "@/config/env";
import { embeddingConfig } from "@/config/embedding";

export type EmbeddingProviderHealth = {
  status: "configured" | "fallback" | "unconfigured";
  provider: "openai" | "local-lexical";
  model: string;
  semantic: boolean;
};

export function getEmbeddingProviderHealth(): EmbeddingProviderHealth {
  const production = process.env.NODE_ENV === "production";

  if (env.EMBEDDING_PROVIDER === "local-lexical") {
    const available = !production;
    return {
      status: available ? "fallback" : "unconfigured",
      provider: "local-lexical",
      model: embeddingConfig.localLexicalModel,
      semantic: false,
    };
  }

  if (env.OPENAI_API_KEY) {
    return {
      status: "configured",
      provider: "openai",
      model: embeddingConfig.model,
      semantic: true,
    };
  }

  if (production || env.EMBEDDING_PROVIDER === "openai") {
    return {
      status: "unconfigured",
      provider: "openai",
      model: embeddingConfig.model,
      semantic: false,
    };
  }

  return {
    status: "fallback",
    provider: "local-lexical",
    model: embeddingConfig.localLexicalModel,
    semantic: false,
  };
}
