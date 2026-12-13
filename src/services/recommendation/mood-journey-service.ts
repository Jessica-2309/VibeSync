import type { MoodInterpretation } from "@/lib/mood/schema";
import { recommendationConfig } from "@/config/recommendation";
import { getEmbeddingService } from "@/services/embeddings/embedding-service-factory";
import { createMoodInterpretationService } from "@/services/mood/mood-interpretation-service-factory";
import { rankTracks, type RankingMetadata, type RankedTrack } from "@/services/recommendation/ranking-engine";
import {
  createMoodJourneyPhases,
  type JourneyPhaseDefinition,
} from "@/services/recommendation/mood-journey-phases";
import { searchTracksByVector } from "@/services/track-service";
import type { QueryEmbedding } from "@/types/embedding";

export type MoodJourneyTrack = RankedTrack & {
  journeyPhaseId: JourneyPhaseDefinition["id"];
  journeyPhaseTitle: string;
};

export type MoodJourneyPhase = Omit<JourneyPhaseDefinition, "query"> & {
  tracks: MoodJourneyTrack[];
};

export type MoodJourneyResult = {
  originalQuery: string;
  interpretedMood: MoodInterpretation;
  playlistTitle: string;
  phases: MoodJourneyPhase[];
  tracks: MoodJourneyTrack[];
  rankingMetadata: RankingMetadata;
};

function artistKey(track: RankedTrack): string {
  return track.artist.trim().toLocaleLowerCase();
}

function titleCase(value: string): string {
  return value.replace(/\b\p{L}/gu, (letter) => letter.toLocaleUpperCase());
}

export async function generateMoodJourney(
  query: string,
  limit: number = recommendationConfig.defaultPlaylistSize,
  options?: { signal?: AbortSignal },
): Promise<MoodJourneyResult> {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > recommendationConfig.maximumPlaylistSize) {
    throw new RangeError(`Mood journey size must be from 1 to ${recommendationConfig.maximumPlaylistSize}.`);
  }

  const interpretedMood = await createMoodInterpretationService().interpret(query, options);
  const phaseDefinitions = createMoodJourneyPhases(query, interpretedMood);
  const embeddings = getEmbeddingService();
  const vectors = await embeddings.embedTexts(
    phaseDefinitions.map(({ query: phaseQuery }) => phaseQuery),
    options,
  );
  const searches = await Promise.all(
    vectors.map((vector) => {
      const requestEmbedding: QueryEmbedding = {
        vector,
        model: embeddings.model,
        dimensions: embeddings.dimensions,
        semantic: embeddings.isSemantic,
      };
      return searchTracksByVector(
        requestEmbedding,
        recommendationConfig.candidatePoolSize,
      );
    }),
  );

  const phases: MoodJourneyPhase[] = [];
  const tracks: MoodJourneyTrack[] = [];
  const selectedIds = new Set<string>();
  const artistCounts = new Map<string, number>();
  let candidatesEvaluated = 0;
  let rankingMetadata: RankingMetadata | undefined;

  for (const [index, phase] of phaseDefinitions.entries()) {
    const search = searches[index];
    if (!search) continue;
    candidatesEvaluated += search.tracks.length;
    const phasesRemaining = phaseDefinitions.length - index;
    const remainingSlots = Math.max(0, limit - tracks.length);
    const phaseLimit =
      remainingSlots === 0 ? 0 : Math.ceil(remainingSlots / phasesRemaining);
    if (phaseLimit === 0) {
      phases.push({
        id: phase.id,
        title: phase.title,
        description: phase.description,
        targetEnergy: phase.targetEnergy,
        profile: phase.profile,
        tracks: [],
      });
      continue;
    }
    const eligible = search.tracks.filter((track) => !selectedIds.has(track.id));
    const preferred = eligible.filter(
      (track) =>
        (artistCounts.get(track.artist.trim().toLocaleLowerCase()) ?? 0) <
        recommendationConfig.artistRepetitionLimit,
    );
    const candidatePool = preferred.length > 0 ? preferred : eligible;
    const allowedLimit =
      preferred.length > 0 ? Math.min(phaseLimit, preferred.length) : phaseLimit;
    const ranked = rankTracks({
      candidates: candidatePool,
      profile: phase.profile,
      limit: allowedLimit,
      embeddingModel: search.model,
      semanticEmbeddings: search.semantic,
      candidatePoolSize: recommendationConfig.candidatePoolSize,
    });
    rankingMetadata = ranked.metadata;
    const phaseTracks: MoodJourneyTrack[] = ranked.tracks.map((track) => ({
      ...track,
      journeyPhaseId: phase.id,
      journeyPhaseTitle: phase.title,
    }));

    for (const track of phaseTracks) {
      selectedIds.add(track.id);
      const key = artistKey(track);
      artistCounts.set(key, (artistCounts.get(key) ?? 0) + 1);
      tracks.push(track);
    }

    phases.push({
      id: phase.id,
      title: phase.title,
      description: phase.description,
      targetEnergy: phase.targetEnergy,
      profile: phase.profile,
      tracks: phaseTracks,
    });
  }

  if (!rankingMetadata) {
    throw new Error("Mood journey could not establish ranking metadata.");
  }

  return {
    originalQuery: query,
    interpretedMood,
    playlistTitle: `${titleCase(interpretedMood.primaryMood === "unspecified" ? "Your Vibe" : interpretedMood.primaryMood)} Journey`,
    phases,
    tracks,
    rankingMetadata: {
      ...rankingMetadata,
      algorithm: "weighted-hybrid-v2",
      candidatesEvaluated,
      tracksReturned: tracks.length,
    },
  };
}
