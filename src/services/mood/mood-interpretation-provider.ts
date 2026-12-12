import type { MoodProfile } from "@/lib/mood/schema";

export type MoodInterpretationProviderKind = "llm" | "deterministic";

export interface MoodInterpretationProvider {
  readonly kind: MoodInterpretationProviderKind;
  interpret(
    description: string,
    options?: { signal?: AbortSignal },
  ): Promise<MoodProfile>;
}
