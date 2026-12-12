import type { MoodInterpretation, MoodProfile } from "@/lib/mood/schema";

export type JourneyPhaseDefinition = {
  id: "unwind" | "reflect" | "immerse" | "restore";
  title: string;
  description: string;
  targetEnergy: number;
  profile: MoodProfile;
  query: string;
};

function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function unique(values: string[], maximum: number): string[] {
  return [...new Set(values)].slice(0, maximum);
}

function energyDescription(value: number): string {
  if (value < 0.34) return "soft low energy";
  if (value < 0.68) return "steady moderate energy";
  return "bright high energy";
}

export function createMoodJourneyPhases(
  query: string,
  mood: MoodInterpretation,
): JourneyPhaseDefinition[] {
  const startingEnergy = mood.energyLevel ?? 0.5;
  const startingValence = mood.valence ?? 0.5;
  const reflectiveMood = mood.secondaryMood ?? "reflective";
  const immersiveMood =
    mood.primaryMood === "unspecified" ? "dreamy" : mood.primaryMood;
  const restoreMood =
    startingEnergy > 0.68
      ? immersiveMood
      : mood.primaryMood === "unspecified"
        ? "peaceful"
        : mood.primaryMood;

  const phases = [
    {
      id: "unwind" as const,
      title: "Unwind",
      description: "Ease into the atmosphere with a softer opening.",
      primaryMood: startingEnergy > 0.68 ? "grounded" : immersiveMood,
      energy: clamp(startingEnergy * 0.68),
      valence: clamp(startingValence - 0.02),
      atmosphere: ["calm"],
    },
    {
      id: "reflect" as const,
      title: "Reflect",
      description: "Turn inward and explore the emotional texture.",
      primaryMood: reflectiveMood,
      energy: clamp(startingEnergy * 0.82),
      valence: clamp(startingValence - 0.07),
      atmosphere: ["introspective"],
    },
    {
      id: "immerse" as const,
      title: "Immerse",
      description: "Move into the central mood of the moment.",
      primaryMood: immersiveMood,
      energy: clamp(startingEnergy),
      valence: clamp(startingValence),
      atmosphere: ["dreamy"],
    },
    {
      id: "restore" as const,
      title: "Restore",
      description: "Land gently while preserving the original mood.",
      primaryMood: restoreMood,
      energy: clamp(startingEnergy * 0.76 + 0.1),
      valence: clamp(startingValence + 0.06),
      atmosphere: ["warm"],
    },
  ];

  return phases.map((phase) => {
    const profile: MoodProfile = {
      primaryMood: phase.primaryMood,
      secondaryMood: mood.primaryMood === phase.primaryMood ? null : mood.primaryMood,
      energyLevel: phase.energy,
      valence: phase.valence,
      atmosphere: unique([...mood.atmosphere, ...phase.atmosphere], 6),
      context: mood.context,
      suggestedGenres: mood.suggestedGenres,
      userIntent: `${phase.title.toLowerCase()} mood journey phase`,
      confidence: mood.confidence,
      isAmbiguous: mood.isAmbiguous,
      clarifyingQuestion: mood.clarifyingQuestion,
    };
    const queryText = [
      query,
      `${phase.title} phase: ${phase.description}`,
      `Mood ${profile.primaryMood}`,
      `${energyDescription(phase.energy)} music`,
      profile.atmosphere.length > 0 ? `Atmosphere ${profile.atmosphere.join(", ")}` : "",
      profile.suggestedGenres.length > 0 ? `Genres ${profile.suggestedGenres.join(", ")}` : "",
      profile.context !== "unspecified" ? `Listening context ${profile.context}` : "",
    ]
      .filter(Boolean)
      .join(". ");
    return {
      id: phase.id,
      title: phase.title,
      description: phase.description,
      targetEnergy: phase.energy,
      profile,
      query: queryText,
    };
  });
}
