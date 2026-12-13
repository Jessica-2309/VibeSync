import type { MoodInterpretation } from "@/lib/mood/schema";
import { recommendationConfig } from "@/config/recommendation";
import { createMoodInterpretationService } from "@/services/mood/mood-interpretation-service-factory";
import {
  rankTracks,
  type RankingMetadata,
  type RankedTrack,
} from "@/services/recommendation/ranking-engine";
import { searchTracksByText } from "@/services/track-service";

export type RecommendationResult = {
  originalQuery: string;
  interpretedMood: MoodInterpretation;
  playlistTitle: string;
  tracks: RankedTrack[];
  rankingMetadata: RankingMetadata;
};

function titleCase(value: string): string {
  return value.replace(/\b\p{L}/gu, (letter) => letter.toLocaleUpperCase());
}

function playlistTitle(profile: MoodInterpretation): string {
  const title =
    profile.primaryMood !== "unspecified"
      ? titleCase(profile.primaryMood)
      : profile.context !== "unspecified"
        ? titleCase(profile.context)
        : "Your Vibe";
  return `${title} Mix`;
}

export async function generateRecommendations(
  query: string,
  limit: number = recommendationConfig.defaultPlaylistSize,
  options?: { signal?: AbortSignal },
): Promise<RecommendationResult> {
  const candidateLimit = recommendationConfig.candidatePoolSize;
  const [mood, search] = await Promise.all([
    createMoodInterpretationService().interpret(query, options),
    searchTracksByText(query, candidateLimit, options),
  ]);
  const ranked = rankTracks({
    candidates: search.tracks,
    profile: mood,
    limit,
    embeddingModel: search.model,
    semanticEmbeddings: search.semantic,
    candidatePoolSize: candidateLimit,
  });

  return {
    originalQuery: query,
    interpretedMood: mood,
    playlistTitle: playlistTitle(mood),
    tracks: ranked.tracks,
    rankingMetadata: ranked.metadata,
  };
}
