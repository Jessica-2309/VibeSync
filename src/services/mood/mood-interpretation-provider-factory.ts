import { env } from "@/config/env";
import { moodInterpretationConfig } from "@/config/mood";
import { DeterministicMoodInterpretationProvider } from "@/services/mood/deterministic-mood-interpretation-provider";
import { OpenAIMoodInterpretationProvider } from "@/services/mood/openai-mood-interpretation-provider";
import type { MoodInterpretationProvider } from "@/services/mood/mood-interpretation-provider";

export type MoodInterpretationProviderSettings = {
  apiKey?: string;
  model?: string;
  selection?: "openai" | "deterministic";
};

export function createMoodInterpretationProvider(
  settings: MoodInterpretationProviderSettings = {
    apiKey: env.OPENAI_API_KEY,
    model: env.OPENAI_MOOD_MODEL ?? moodInterpretationConfig.defaultModel,
    selection: env.MOOD_INTERPRETATION_PROVIDER,
  },
): MoodInterpretationProvider {
  if (settings.selection === "deterministic") {
    return new DeterministicMoodInterpretationProvider();
  }

  if (!settings.apiKey) {
    console.warn(
      "[mood] OPENAI_API_KEY is missing; using deterministic mood interpretation.",
    );
    return new DeterministicMoodInterpretationProvider();
  }

  return new OpenAIMoodInterpretationProvider(
    settings.apiKey,
    settings.model ?? moodInterpretationConfig.defaultModel,
  );
}
