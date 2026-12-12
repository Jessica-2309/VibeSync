import { z } from "zod";

export const MoodDescriptionSchema = z.string().trim().min(3).max(1000);

export const MoodProfileSchema = z.object({
  primaryMood: z.string().trim().min(1).max(80),
  secondaryMood: z.string().trim().min(1).max(80).nullable(),
  energyLevel: z.number().min(0).max(1).nullable(),
  valence: z.number().min(0).max(1).nullable(),
  atmosphere: z.array(z.string().trim().min(1).max(40)).max(6),
  context: z.string().trim().min(1).max(80),
  suggestedGenres: z.array(z.string().trim().min(1).max(40)).max(5),
  userIntent: z.string().trim().min(1).max(80),
  confidence: z.number().min(0).max(1),
  isAmbiguous: z.boolean(),
  clarifyingQuestion: z.string().trim().min(1).max(240).nullable(),
});

export const MoodInterpretationSchema = MoodProfileSchema.extend({
  source: z.enum(["llm", "deterministic"]),
});

export type MoodProfile = z.infer<typeof MoodProfileSchema>;
export type MoodInterpretation = z.infer<typeof MoodInterpretationSchema>;
