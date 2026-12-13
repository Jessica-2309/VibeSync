import {
  recommendationConfig,
  resolveRankingWeights,
  type RankingWeights,
} from "@/config/recommendation";
import { constructPlaylist } from "@/services/recommendation/playlist-constructor";
import { scoreCandidates } from "@/services/recommendation/scoring";
import type { MoodProfile } from "@/lib/mood/schema";
import type {
  RankedTrack,
  RankingMetadata,
} from "@/types/recommendation";
import type { SimilarTrack } from "@/types/track";

export type {
  MetadataMatch,
  RankedTrack,
  RankingMetadata,
  ScoreBreakdown,
} from "@/types/recommendation";

export type RankingInput = {
  candidates: SimilarTrack[];
  profile: MoodProfile;
  limit: number;
  embeddingModel: string;
  semanticEmbeddings: boolean;
  candidatePoolSize?: number;
  weights?: Partial<RankingWeights>;
  artistRepetitionLimit?: number;
  maximumRelevanceDropForDiversity?: number;
  energyTransitionPenalty?: number;
};

export function rankTracks({
  candidates,
  profile,
  limit,
  embeddingModel,
  semanticEmbeddings,
  candidatePoolSize = recommendationConfig.candidatePoolSize,
  weights: weightOverrides,
  artistRepetitionLimit = recommendationConfig.artistRepetitionLimit,
  maximumRelevanceDropForDiversity =
    recommendationConfig.maximumRelevanceDropForDiversity,
  energyTransitionPenalty = recommendationConfig.energyTransitionPenalty,
}: RankingInput): { tracks: RankedTrack[]; metadata: RankingMetadata } {
  if (!Number.isSafeInteger(limit) || limit < 1) {
    throw new RangeError("Recommendation limit must be a positive safe integer.");
  }
  if (!Number.isSafeInteger(candidatePoolSize) || candidatePoolSize < 1) {
    throw new RangeError("Candidate pool size must be a positive safe integer.");
  }

  const weights = resolveRankingWeights(weightOverrides);
  const tracks = constructPlaylist(
    scoreCandidates(candidates, profile, weights),
    limit,
    {
      weights,
      artistRepetitionLimit,
      maximumRelevanceDropForDiversity,
      energyTransitionPenalty,
      semanticEmbeddings,
    },
  );
  return {
    tracks,
    metadata: {
      algorithm: "weighted-hybrid-v2",
      embeddingModel,
      semanticEmbeddings,
      candidatePoolSize,
      candidatesEvaluated: candidates.length,
      tracksReturned: tracks.length,
      scoreScale: "0-1",
      normalization: "weighted mean over available signals",
      weights,
      artistRepetitionLimit,
    },
  };
}
