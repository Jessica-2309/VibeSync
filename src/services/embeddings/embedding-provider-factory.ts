import { env } from "@/config/env";
import { LocalLexicalEmbeddingProvider } from "@/services/embeddings/local-lexical-embedding-provider";
import { OpenAIEmbeddingProvider } from "@/services/embeddings/openai-embedding-provider";
import type { EmbeddingProvider } from "@/services/embeddings/embedding-provider";

export type EmbeddingProviderSettings = {
  apiKey?: string;
  selection?: "openai" | "local-lexical";
  isProduction: boolean;
};

export class EmbeddingProviderConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EmbeddingProviderConfigurationError";
  }
}

export function createEmbeddingProvider(
  settings: EmbeddingProviderSettings = {
    apiKey: env.OPENAI_API_KEY,
    selection: env.EMBEDDING_PROVIDER,
    isProduction: process.env.NODE_ENV === "production",
  },
): EmbeddingProvider {
  if (settings.selection === "local-lexical") {
    if (settings.isProduction) {
      throw new EmbeddingProviderConfigurationError(
        "The local lexical embedding fallback is development-only; configure OpenAI for production.",
      );
    }
    console.warn(
      "[embeddings] Using the local lexical fallback. Its vectors are not semantic.",
    );
    return new LocalLexicalEmbeddingProvider();
  }

  if (!settings.apiKey) {
    if (settings.selection === "openai" || settings.isProduction) {
      throw new EmbeddingProviderConfigurationError(
        "OPENAI_API_KEY is required for the OpenAI embedding provider.",
      );
    }
    console.warn(
      "[embeddings] OPENAI_API_KEY is missing; using the development-only lexical fallback. These vectors do not provide semantic search.",
    );
    return new LocalLexicalEmbeddingProvider();
  }

  return new OpenAIEmbeddingProvider(settings.apiKey);
}
