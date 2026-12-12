import type { MoodProfile } from "@/lib/mood/schema";
import type {
  CompatibilityScores,
  MetadataMatch,
} from "@/types/recommendation";
import type { SimilarTrack } from "@/types/track";

const moodGroups = [
  ["peaceful", "calm", "serene", "relaxing", "relaxed"],
  ["melancholic", "melancholy", "sad", "blue", "lonely"],
  ["nostalgic", "nostalgia", "wistful", "longing"],
  ["upbeat", "energetic", "lively", "excited"],
  ["joyful", "happy", "cheerful"],
  ["dreamy", "ethereal", "hazy"],
  ["reflective", "introspective", "thoughtful"],
  ["focused", "concentrated"],
  ["angry", "frustrated", "furious"],
  ["romantic", "intimate"],
  ["dark", "moody", "ominous"],
  ["cinematic", "epic"],
];

const moodCanonical = new Map<string, string>();
for (const group of moodGroups) {
  const [canonical, ...aliases] = group;
  if (canonical) {
    moodCanonical.set(canonical, canonical);
    for (const alias of aliases) moodCanonical.set(alias, canonical);
  }
}

const contextAliases = new Map<string, string>([
  ["cafe", "cafe"],
  ["coffee shop", "cafe"],
  ["commute", "driving"],
  ["drive", "driving"],
  ["driving", "driving"],
  ["exercise", "workout"],
  ["gym", "workout"],
  ["workout", "workout"],
  ["coding", "programming"],
  ["programming", "programming"],
  ["concentration", "focus"],
  ["studying", "focus"],
  ["focus", "focus"],
  ["sleeping", "sleep"],
  ["sleep", "sleep"],
  ["social", "socializing"],
  ["socializing", "socializing"],
  ["outdoor activity", "outdoors"],
  ["outdoors", "outdoors"],
  ["road trip", "road trip"],
]);

const contextLabels = new Set([
  "rainy", "late night", "night", "morning", "summer", "sunny", "driving",
  "workout", "reading", "cafe", "programming", "dinner", "relaxation",
  "sleep", "focus", "socializing", "party", "outdoors", "urban",
  "cinematic", "cooking", "road trip", "walking",
]);

function normalize(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, " ");
}

function moodCategory(value: string): string {
  const label = normalize(value);
  return moodCanonical.get(label) ?? label;
}

function contextCategory(value: string): string | null {
  const label = normalize(value);
  const category = contextAliases.get(label) ?? label;
  return contextLabels.has(category) ? category : null;
}

function round(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

function addMatch(
  matches: MetadataMatch[],
  signal: MetadataMatch["signal"],
  compatibility: number,
  matched: boolean,
  evidence: string,
): void {
  matches.push({ signal, compatibility: round(compatibility), matched, evidence });
}

export function scoreMetadataCompatibility(
  track: SimilarTrack,
  profile: MoodProfile,
): {
  scores: Omit<CompatibilityScores, "semanticSimilarity">;
  metadataMatches: MetadataMatch[];
} {
  const metadataMatches: MetadataMatch[] = [];
  const requestedMoods = new Set(
    [profile.primaryMood, profile.secondaryMood]
      .filter(
        (mood): mood is string =>
          mood !== null && normalize(mood) !== "unspecified",
      )
      .map(moodCategory),
  );
  const requestedContexts = new Set(
    [profile.context, ...profile.atmosphere]
      .filter((context) => normalize(context) !== "unspecified")
      .map(contextCategory)
      .filter((context): context is string => context !== null),
  );

  const catalogContextTags = track.moodTags
    .map(contextCategory)
    .filter((context): context is string => context !== null);
  const catalogMoodTags = track.moodTags
    .filter((tag) => contextCategory(tag) === null)
    .map(moodCategory);

  let moodCompatibility: number | null = null;
  if (requestedMoods.size > 0 && catalogMoodTags.length > 0) {
    const matched = [...requestedMoods].filter((mood) =>
      catalogMoodTags.includes(mood),
    );
    moodCompatibility = matched.length / requestedMoods.size;
    addMatch(
      metadataMatches,
      "mood",
      moodCompatibility,
      matched.length > 0,
      matched.length > 0
        ? `Catalog mood tags match ${matched.join(", ")}.`
        : `Catalog mood tags ${catalogMoodTags.join(", ")} do not match the interpreted mood.`,
    );
  }

  let energyCompatibility: number | null = null;
  if (profile.energyLevel !== null && track.energyLevel !== null) {
    energyCompatibility = 1 - Math.abs(profile.energyLevel - track.energyLevel);
    addMatch(
      metadataMatches,
      "energy",
      energyCompatibility,
      energyCompatibility >= 0.65,
      `Measured energy ${track.energyLevel.toFixed(2)} versus requested ${profile.energyLevel.toFixed(2)}.`,
    );
  }

  let valenceCompatibility: number | null = null;
  if (profile.valence !== null && track.valence !== null) {
    valenceCompatibility = 1 - Math.abs(profile.valence - track.valence);
    addMatch(
      metadataMatches,
      "valence",
      valenceCompatibility,
      valenceCompatibility >= 0.65,
      `Measured valence ${track.valence.toFixed(2)} versus requested ${profile.valence.toFixed(2)}.`,
    );
  }

  const suggestedGenres = new Set(profile.suggestedGenres.map(normalize));
  const genreCompatibility =
    track.genre && suggestedGenres.size > 0
      ? Number(suggestedGenres.has(normalize(track.genre)))
      : null;
  if (genreCompatibility !== null) {
    addMatch(
      metadataMatches,
      "genre",
      genreCompatibility,
      genreCompatibility === 1,
      genreCompatibility === 1
        ? `Catalog genre ${track.genre} matches a suggested genre.`
        : `Catalog genre ${track.genre} differs from the suggested genres ${[...suggestedGenres].join(", ")}.`,
    );
  }

  let contextCompatibility: number | null = null;
  if (requestedContexts.size > 0 && catalogContextTags.length > 0) {
    const matched = [...requestedContexts].filter((context) =>
      catalogContextTags.includes(context),
    );
    contextCompatibility = matched.length / requestedContexts.size;
    addMatch(
      metadataMatches,
      "context",
      contextCompatibility,
      matched.length > 0,
      matched.length > 0
        ? `Catalog tags match listening context ${matched.join(", ")}.`
        : `Catalog context tags ${catalogContextTags.join(", ")} do not match the requested scene.`,
    );
  }

  return {
    scores: {
      moodCompatibility,
      energyCompatibility,
      valenceCompatibility,
      genreCompatibility,
      contextCompatibility,
    },
    metadataMatches,
  };
}
