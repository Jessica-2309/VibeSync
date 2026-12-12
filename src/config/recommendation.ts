import { z } from "zod";

export const RankingWeightsSchema = z
  .object({
    semanticSimilarity: z.number().finite().min(0),
    moodCompatibility: z.number().finite().min(0),
    energyCompatibility: z.number().finite().min(0),
    valenceCompatibility: z.number().finite().min(0),
    genreCompatibility: z.number().finite().min(0),
    contextCompatibility: z.number().finite().min(0),
    diversityScore: z.number().finite().min(0),
  })
  .strict()
  .refine(
    (weights) => Object.values(weights).some((weight) => weight > 0),
    "At least one ranking weight must be greater than zero.",
  );

export type RankingWeights = z.infer<typeof RankingWeightsSchema>;

export const DEFAULT_RANKING_WEIGHTS: RankingWeights = {
  semanticSimilarity: 0.4,
  moodCompatibility: 0.2,
  energyCompatibility: 0.15,
  valenceCompatibility: 0.1,
  genreCompatibility: 0.1,
  contextCompatibility: 0.05,
  diversityScore: 0.05,
};

export const recommendationConfig = {
  candidatePoolSize: 100,
  defaultPlaylistSize: 20,
  maximumPlaylistSize: 20,
  artistRepetitionLimit: 2,
  maximumRelevanceDropForDiversity: 0.08,
  energyTransitionPenalty: 0.035,
  rankingWeights: DEFAULT_RANKING_WEIGHTS,
} as const;

export function resolveRankingWeights(
  overrides: Partial<RankingWeights> = {},
): RankingWeights {
  const parsed = RankingWeightsSchema.safeParse({
    ...DEFAULT_RANKING_WEIGHTS,
    ...overrides,
  });
  if (!parsed.success) {
    throw new Error("Invalid recommendation ranking weights.", {
      cause: parsed.error,
    });
  }
  return parsed.data;
}
