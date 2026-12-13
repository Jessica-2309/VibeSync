import { z } from "zod";
import { moodInterpretationConfig } from "@/config/mood";
import {
  MoodDescriptionSchema,
  MoodProfileSchema,
  type MoodInterpretation,
  type MoodProfile,
} from "@/lib/mood/schema";
import { summarizeError } from "@/lib/error-summary";
import { DeterministicMoodInterpretationProvider } from "@/services/mood/deterministic-mood-interpretation-provider";
import type { MoodInterpretationProvider } from "@/services/mood/mood-interpretation-provider";

const DEFAULT_CLARIFYING_QUESTION =
  "What mood or listening situation should the music fit best?";

export class MoodInputValidationError extends Error {
  constructor(readonly issues: z.ZodError["issues"]) {
    super("Mood description must contain 3 to 1000 characters.");
    this.name = "MoodInputValidationError";
  }
}

export class MoodInterpretationService {
  constructor(
    private readonly provider: MoodInterpretationProvider,
    private readonly fallbackProvider: MoodInterpretationProvider =
      new DeterministicMoodInterpretationProvider(),
    private readonly minimumConfidence =
      moodInterpretationConfig.minimumConfidence,
  ) {}

  async interpret(
    description: string,
    options?: { signal?: AbortSignal },
  ): Promise<MoodInterpretation> {
    const input = MoodDescriptionSchema.safeParse(description);
    if (!input.success) {
      throw new MoodInputValidationError(input.error.issues);
    }

    try {
      const profile = MoodProfileSchema.parse(
        await this.provider.interpret(input.data, options),
      );
      return this.toResult(profile, this.provider.kind);
    } catch (error) {
      if (options?.signal?.aborted) {
        throw error;
      }
      console.warn(
        `[mood] Primary interpretation failed (${summarizeError(error)}); using deterministic fallback.`,
      );
      const profile = MoodProfileSchema.parse(
        await this.fallbackProvider.interpret(input.data, options),
      );
      return this.toResult(profile, "deterministic");
    }
  }

  private toResult(
    profile: MoodProfile,
    source: MoodInterpretation["source"],
  ): MoodInterpretation {
    const isAmbiguous =
      profile.isAmbiguous ||
      profile.confidence < this.minimumConfidence;

    return {
      ...profile,
      isAmbiguous,
      clarifyingQuestion: isAmbiguous
        ? profile.clarifyingQuestion ?? DEFAULT_CLARIFYING_QUESTION
        : null,
      source,
    };
  }
}
