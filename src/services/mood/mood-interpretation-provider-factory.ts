import { DeterministicMoodInterpretationProvider } from "@/services/mood/deterministic-mood-interpretation-provider";
import type { MoodInterpretationProvider } from "@/services/mood/mood-interpretation-provider";

export function createMoodInterpretationProvider(): MoodInterpretationProvider {
  return new DeterministicMoodInterpretationProvider();
}
