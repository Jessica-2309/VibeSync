import type { MoodProfile } from "@/lib/mood/schema";
import type { SimilarTrack } from "@/types/track";

export type RankedTrack = SimilarTrack & {
  matchScore: number;
  explanation: string;
};

export type RankingMetadata = {
  algorithm: "semantic-mood-v1";
  embeddingModel: string;
  semanticEmbeddings: boolean;
  candidatesEvaluated: number;
  tracksReturned: number;
  scoreScale: "0-1";
};

type RankingInput = {
  candidates: SimilarTrack[];
  profile: MoodProfile;
  limit: number;
  embeddingModel: string;
  semanticEmbeddings: boolean;
};

function normalized(value: string): string {
  return value.trim().toLocaleLowerCase();
}

function bounded(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function roundScore(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

export function rankTracks({
  candidates,
  profile,
  limit,
  embeddingModel,
  semanticEmbeddings,
}: RankingInput): { tracks: RankedTrack[]; metadata: RankingMetadata } {
  const expectedTags = new Set(
    [
      profile.primaryMood,
      profile.secondaryMood,
      ...profile.atmosphere,
      profile.context,
      profile.userIntent,
    ]
      .filter((tag): tag is string => Boolean(tag))
      .map(normalized)
      .filter((tag) => tag !== "unspecified"),
  );
  const expectedGenres = new Set(profile.suggestedGenres.map(normalized));

  const scored = candidates.map((track) => {
    const components: Array<{ value: number; weight: number }> = [
      { value: bounded((track.similarity + 1) / 2), weight: 0.62 },
    ];
    const explanation: string[] = [
      semanticEmbeddings
        ? "Retrieved by semantic similarity to your description."
        : "Retrieved by local lexical similarity; this fallback is not semantic.",
    ];

    if (profile.energyLevel !== null && track.energyLevel !== null) {
      const energyFit = 1 - Math.abs(profile.energyLevel - track.energyLevel);
      components.push({
        value: energyFit,
        weight: 0.12,
      });
      if (energyFit >= 0.65) {
        explanation.push("Its recorded energy level fits the requested mood.");
      }
    }
    if (profile.valence !== null && track.valence !== null) {
      const valenceFit = 1 - Math.abs(profile.valence - track.valence);
      components.push({
        value: valenceFit,
        weight: 0.1,
      });
      if (valenceFit >= 0.65) {
        explanation.push("Its recorded valence fits the requested mood.");
      }
    }

    const matchedTags = track.moodTags.filter((tag) =>
      expectedTags.has(normalized(tag)),
    );
    if (track.moodTags.length > 0 && expectedTags.size > 0) {
      components.push({
        value: Math.min(1, matchedTags.length / Math.max(1, expectedTags.size)),
        weight: 0.1,
      });
      if (matchedTags.length > 0) {
        explanation.push(`Catalog mood tags include ${matchedTags.join(", ")}.`);
      }
    }

    if (track.genre && expectedGenres.size > 0) {
      const genreMatches = expectedGenres.has(normalized(track.genre));
      components.push({ value: genreMatches ? 1 : 0, weight: 0.06 });
      if (genreMatches) {
        explanation.push(`Its ${track.genre} genre fits the interpreted profile.`);
      }
    }

    const weightedScore = components.reduce(
      (sum, component) => sum + component.value * component.weight,
      0,
    );
    const totalWeight = components.reduce(
      (sum, component) => sum + component.weight,
      0,
    );

    return {
      ...track,
      matchScore: roundScore(weightedScore / totalWeight),
      explanation: explanation.join(" "),
    };
  });

  const tracks = scored
    .sort(
      (left, right) =>
        right.matchScore - left.matchScore ||
        left.title.localeCompare(right.title) ||
        left.id.localeCompare(right.id),
    )
    .slice(0, limit);

  return {
    tracks,
    metadata: {
      algorithm: "semantic-mood-v1",
      embeddingModel,
      semanticEmbeddings,
      candidatesEvaluated: candidates.length,
      tracksReturned: tracks.length,
      scoreScale: "0-1",
    },
  };
}
