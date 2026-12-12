import { createMoodInterpretationProvider } from "@/services/mood/mood-interpretation-provider-factory";
import { MoodInterpretationService } from "@/services/mood/mood-interpretation-service";

export function createMoodInterpretationService(): MoodInterpretationService {
  return new MoodInterpretationService(createMoodInterpretationProvider());
}
