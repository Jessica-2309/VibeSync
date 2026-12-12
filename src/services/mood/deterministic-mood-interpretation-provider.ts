import type { MoodProfile } from "@/lib/mood/schema";
import type { MoodInterpretationProvider } from "@/services/mood/mood-interpretation-provider";

type MoodRule = {
  mood: string;
  terms: string[];
  energy: number;
  valence: number;
  genres: string[];
};

type ContextRule = {
  context: string;
  intent: string;
  terms: string[];
  genres: string[];
  energy: number | null;
};

const moodRules: MoodRule[] = [
  {
    mood: "peaceful",
    terms: ["peaceful", "calm", "serene", "relaxing", "relaxed", "quiet", "unwind"],
    energy: 0.22,
    valence: 0.58,
    genres: ["ambient", "classical", "acoustic"],
  },
  {
    mood: "melancholic",
    terms: ["melancholic", "melancholy", "sad", "blue", "heartbroken", "lonely"],
    energy: 0.3,
    valence: 0.2,
    genres: ["indie", "folk", "ambient"],
  },
  {
    mood: "nostalgic",
    terms: ["nostalgic", "nostalgia", "longing", "wistful", "remembering"],
    energy: 0.38,
    valence: 0.4,
    genres: ["indie", "soul", "classic rock"],
  },
  {
    mood: "upbeat",
    terms: ["upbeat", "energetic", "excited", "lively", "hyped"],
    energy: 0.84,
    valence: 0.82,
    genres: ["pop", "dance", "electronic"],
  },
  {
    mood: "joyful",
    terms: ["joyful", "happy", "cheerful", "joy", "good mood"],
    energy: 0.7,
    valence: 0.9,
    genres: ["pop", "soul", "funk"],
  },
  {
    mood: "dreamy",
    terms: ["dreamy", "ethereal", "floaty", "hazy"],
    energy: 0.32,
    valence: 0.58,
    genres: ["dream pop", "ambient", "indie"],
  },
  {
    mood: "reflective",
    terms: ["reflective", "introspective", "thoughtful", "late night", "empty city", "night drive"],
    energy: 0.34,
    valence: 0.43,
    genres: ["ambient", "indie", "jazz"],
  },
  {
    mood: "focused",
    terms: ["focused", "focus", "concentrate", "concentration"],
    energy: 0.38,
    valence: 0.55,
    genres: ["ambient", "classical", "instrumental"],
  },
  {
    mood: "angry",
    terms: ["angry", "anger", "frustrated", "furious", "aggressive"],
    energy: 0.88,
    valence: 0.16,
    genres: ["rock", "metal", "hip-hop"],
  },
  {
    mood: "romantic",
    terms: ["romantic", "romance", "intimate", "love"],
    energy: 0.42,
    valence: 0.78,
    genres: ["soul", "jazz", "r&b"],
  },
  {
    mood: "dark",
    terms: ["dark", "moody", "ominous"],
    energy: 0.48,
    valence: 0.2,
    genres: ["electronic", "ambient", "industrial"],
  },
  {
    mood: "cinematic",
    terms: ["cinematic", "film score", "soundtrack"],
    energy: 0.5,
    valence: 0.5,
    genres: ["soundtrack", "classical", "ambient"],
  },
];

const contextRules: ContextRule[] = [
  {
    context: "sleep",
    intent: "sleep",
    terms: ["sleep", "sleeping", "bedtime", "fall asleep"],
    genres: ["ambient", "classical"],
    energy: 0.16,
  },
  {
    context: "workout",
    intent: "exercise",
    terms: ["workout", "exercise", "gym", "training", "running", "run", "jog"],
    genres: ["rock", "hip-hop", "electronic"],
    energy: 0.86,
  },
  {
    context: "driving",
    intent: "driving",
    terms: ["driving", "drive", "road trip", "commute", "car"],
    genres: ["indie", "rock", "electronic"],
    energy: 0.48,
  },
  {
    context: "reading",
    intent: "reading",
    terms: ["reading", "read", "book", "study"],
    genres: ["ambient", "classical", "jazz"],
    energy: 0.28,
  },
  {
    context: "relaxation",
    intent: "relaxation",
    terms: ["stressful", "stressed", "stress", "relax", "relaxing", "unwind", "rest", "wind down", "decompress"],
    genres: ["ambient", "acoustic", "classical"],
    energy: 0.22,
  },
  {
    context: "focus",
    intent: "concentration",
    terms: ["studying", "study", "working", "work", "focus", "concentrate"],
    genres: ["ambient", "classical", "instrumental"],
    energy: 0.38,
  },
  {
    context: "socializing",
    intent: "socializing",
    terms: ["party", "friends", "celebrate", "celebration", "dancing", "dance"],
    genres: ["pop", "dance", "funk"],
    energy: 0.76,
  },
  {
    context: "outdoors",
    intent: "outdoor activity",
    terms: ["walking", "walk", "hiking", "hike", "outdoors", "nature"],
    genres: ["folk", "indie", "acoustic"],
    energy: 0.52,
  },
  {
    context: "cooking",
    intent: "cooking",
    terms: ["cooking", "cook", "kitchen"],
    genres: ["soul", "jazz", "indie"],
    energy: 0.48,
  },
  {
    context: "dining",
    intent: "dining",
    terms: ["dinner", "dining", "meal"],
    genres: ["jazz", "soul", "classical"],
    energy: 0.35,
  },
];

const atmosphereRules = [
  { label: "rainy", terms: ["rain", "rainy", "storm", "drizzle"] },
  { label: "late-night", terms: ["late night", "midnight", "after dark", "night"] },
  { label: "urban", terms: ["city", "urban", "street", "streets"] },
  { label: "dreamy", terms: ["dreamy", "ethereal", "hazy"] },
  { label: "introspective", terms: ["introspective", "reflective", "alone", "thoughtful"] },
  { label: "cozy", terms: ["cozy", "coffee shop", "cafe", "café", "warm"] },
  { label: "sunny", terms: ["sunny", "sunshine", "bright", "beach", "summer"] },
  { label: "morning", terms: ["morning", "dawn", "sunrise"] },
  { label: "dark", terms: ["dark", "moody", "ominous"] },
  { label: "cinematic", terms: ["cinematic", "movie-like", "soundtrack"] },
  { label: "outdoors", terms: ["outdoors", "nature", "forest", "mountain"] },
  { label: "intense", terms: ["intense", "heavy", "powerful"] },
  { label: "romantic", terms: ["romantic", "candlelit", "candle"] },
] as const;

const DEFAULT_QUESTION =
  "What mood or listening situation should the music fit best?";

function tokenize(value: string): string[] {
  return value.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

function termPosition(tokens: string[], terms: string[]): number | null {
  let firstPosition: number | null = null;
  for (const term of terms) {
    const phrase = tokenize(term);
    for (let start = 0; start <= tokens.length - phrase.length; start += 1) {
      if (phrase.every((word, offset) => tokens[start + offset] === word)) {
        firstPosition =
          firstPosition === null ? start : Math.min(firstPosition, start);
        break;
      }
    }
  }
  return firstPosition;
}

function unique(values: string[], limit: number): string[] {
  return [...new Set(values)].slice(0, limit);
}

export class DeterministicMoodInterpretationProvider
  implements MoodInterpretationProvider
{
  readonly kind = "deterministic" as const;

  async interpret(description: string): Promise<MoodProfile> {
    const tokens = tokenize(description);
    const matchedMoods = moodRules
      .map((rule) => ({
        rule,
        position: termPosition(tokens, rule.terms),
      }))
      .filter(
        (match): match is { rule: MoodRule; position: number } =>
          match.position !== null,
      )
      .sort((left, right) => left.position - right.position);
    const matchedContexts = contextRules
      .map((rule) => ({
        rule,
        position: termPosition(tokens, rule.terms),
      }))
      .filter(
        (match): match is { rule: ContextRule; position: number } =>
          match.position !== null,
      )
      .sort((left, right) => left.position - right.position);
    const atmosphere = atmosphereRules
      .map(({ label, terms }) =>
        termPosition(tokens, [...terms]) === null ? null : label,
      )
      .filter((label): label is (typeof atmosphereRules)[number]["label"] =>
        label !== null,
      );

    const primary = matchedMoods[0]?.rule;
    const context = matchedContexts[0]?.rule;
    const isAmbiguous = !primary && !context;
    const confidence = isAmbiguous
      ? 0.2
      : Math.min(
          0.94,
          0.42 +
            (primary ? 0.18 : 0) +
            (context ? 0.18 : 0) +
            (atmosphere.length > 0 ? 0.05 : 0) +
            (matchedMoods.length > 1 ? 0.08 : 0),
        ) - (matchedContexts.length > 1 ? 0.1 : 0);

    const suggestedGenres = unique(
      [...(primary?.genres ?? []), ...(context?.genres ?? [])],
      5,
    );

    return {
      primaryMood: primary?.mood ?? "unspecified",
      secondaryMood: matchedMoods[1]?.rule.mood ?? null,
      energyLevel:
        primary && context?.energy !== null && context?.energy !== undefined
          ? Math.max(primary.energy, context.energy)
          : primary?.energy ?? context?.energy ?? null,
      valence: primary?.valence ?? null,
      atmosphere: atmosphere.slice(0, 6),
      context: context?.context ?? "unspecified",
      suggestedGenres,
      userIntent: context?.intent ?? (primary ? "mood-based listening" : "clarification"),
      confidence,
      isAmbiguous,
      clarifyingQuestion: isAmbiguous ? DEFAULT_QUESTION : null,
    };
  }
}
