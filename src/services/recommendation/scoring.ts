import {
  resolveRankingWeights,
  type RankingWeights,
} from "@/config/recommendation";
import { scoreMetadataCompatibility } from "@/services/recommendation/metadata-compatibility";
import type {
  CompatibilityScores,
  RankedTrack,
  ScoredCandidate,
  ScoreBreakdown,
} from "@/types/recommendation";
import type { SimilarTrack } from "@/types/track";

type WeightedComponent = {
  key: keyof RankingWeights;
  value: number | null;
};

function round(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

function bounded(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function weightedMean(
  components: WeightedComponent[],
  weights: RankingWeights,
): {
  score: number;
  normalizedWeights: Partial<Record<keyof RankingWeights, number>>;
} {
  const active = components.filter(
    (component): component is WeightedComponent & { value: number } =>
      component.value !== null && weights[component.key] > 0,
  );
  const totalWeight = active.reduce(
    (total, component) => total + weights[component.key],
    0,
  );
  if (totalWeight === 0) return { score: 0, normalizedWeights: {} };

  const normalizedWeights: Partial<Record<keyof RankingWeights, number>> = {};
  for (const component of active) {
    normalizedWeights[component.key] = round(
      weights[component.key] / totalWeight,
    );
  }
  return {
    score: round(
      active.reduce(
        (total, component) =>
          total + component.value * weights[component.key],
        0,
      ) / totalWeight,
    ),
    normalizedWeights,
  };
}

function compatibilityComponents(scores: CompatibilityScores): WeightedComponent[] {
  return [
    { key: "semanticSimilarity", value: scores.semanticSimilarity },
    { key: "moodCompatibility", value: scores.moodCompatibility },
    { key: "energyCompatibility", value: scores.energyCompatibility },
    { key: "valenceCompatibility", value: scores.valenceCompatibility },
    { key: "genreCompatibility", value: scores.genreCompatibility },
    { key: "contextCompatibility", value: scores.contextCompatibility },
  ];
}

export function scoreCandidates(
  candidates: readonly SimilarTrack[],
  profile: Parameters<typeof scoreMetadataCompatibility>[1],
  weightOverrides: Partial<RankingWeights> = {},
): ScoredCandidate[] {
  const weights = resolveRankingWeights(weightOverrides);
  return candidates.map((track) => {
    const metadata = scoreMetadataCompatibility(track, profile);
    const semanticSimilarity = Number.isFinite(track.similarity)
      ? bounded((track.similarity + 1) / 2)
      : 0;
    const scores: CompatibilityScores = {
      semanticSimilarity,
      ...metadata.scores,
    };
    const relevance = weightedMean(compatibilityComponents(scores), weights);
    return {
      track,
      scores,
      metadataMatches: metadata.metadataMatches,
      relevanceScore: relevance.score,
    };
  });
}

export function rankScoredCandidate(
  candidate: ScoredCandidate,
  diversityScore: number,
  weights: RankingWeights,
  semanticEmbeddings: boolean,
  position: number,
): RankedTrack {
  const components: CompatibilityScores & { diversityScore: number } = {
    ...candidate.scores,
    diversityScore: bounded(diversityScore),
  };
  const aggregate = weightedMean(
    [
      ...compatibilityComponents(candidate.scores),
      { key: "diversityScore", value: components.diversityScore },
    ],
    weights,
  );
  const scoreBreakdown: ScoreBreakdown = {
    ...components,
    normalizedWeights: aggregate.normalizedWeights,
  };
  const rawSimilarity = Number.isFinite(candidate.track.similarity)
    ? candidate.track.similarity.toFixed(2)
    : "unavailable";
  const semanticText = semanticEmbeddings
    ? `Cosine semantic similarity is ${rawSimilarity} (normalized ${candidate.scores.semanticSimilarity.toFixed(2)}).`
    : `Cosine similarity is ${rawSimilarity} (normalized ${candidate.scores.semanticSimilarity.toFixed(2)}) from local lexical embeddings, which are not semantic.`;
  const metadataText = candidate.metadataMatches.map(
    ({ compatibility, evidence }) =>
      `${evidence} Compatibility: ${compatibility.toFixed(2)}.`,
  );
  return {
    ...candidate.track,
    semanticSimilarityScore: candidate.scores.semanticSimilarity,
    rankingScore: aggregate.score,
    matchScore: aggregate.score,
    position,
    metadataMatches: candidate.metadataMatches,
    scoreBreakdown,
    explanation: [
      semanticText,
      ...metadataText,
      `Playlist diversity contribution: ${scoreBreakdown.diversityScore.toFixed(2)}.`,
    ].join(" "),
  };
}
