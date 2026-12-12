import assert from "node:assert/strict";
import test from "node:test";
import { DeterministicMoodInterpretationProvider } from "@/services/mood/deterministic-mood-interpretation-provider";
import type { MoodProfile } from "@/lib/mood/schema";
import type { MoodInterpretationProvider } from "@/services/mood/mood-interpretation-provider";
import { createMoodInterpretationProvider } from "@/services/mood/mood-interpretation-provider-factory";
import {
  MoodInputValidationError,
  MoodInterpretationService,
} from "@/services/mood/mood-interpretation-service";

const deterministic = new DeterministicMoodInterpretationProvider();
const deterministicService = new MoodInterpretationService(deterministic);

const scenarios: Array<{
  description: string;
  primaryMood: string;
  context: string;
  atmosphere?: string;
  secondaryMood?: string;
}> = [
  {
    description: "I want something peaceful after a stressful day.",
    primaryMood: "peaceful",
    context: "relaxation",
  },
  {
    description: "Music for a late-night drive through an empty city.",
    primaryMood: "reflective",
    context: "driving",
    atmosphere: "urban",
  },
  {
    description: "Something nostalgic and melancholic.",
    primaryMood: "nostalgic",
    context: "unspecified",
    secondaryMood: "melancholic",
  },
  {
    description: "Give me upbeat music for a workout.",
    primaryMood: "upbeat",
    context: "workout",
  },
  {
    description: "I want dreamy music for reading in a coffee shop.",
    primaryMood: "dreamy",
    context: "reading",
    atmosphere: "cozy",
  },
  {
    description: "Calm instrumental music to help me fall asleep.",
    primaryMood: "peaceful",
    context: "sleep",
  },
  {
    description: "I need focused music while studying for an exam.",
    primaryMood: "focused",
    context: "focus",
  },
  {
    description: "Play joyful songs for a party with friends.",
    primaryMood: "joyful",
    context: "socializing",
  },
  {
    description: "A rainy afternoon playlist for quiet reflection.",
    primaryMood: "peaceful",
    context: "unspecified",
    atmosphere: "rainy",
  },
  {
    description: "Intense angry music while I train at the gym.",
    primaryMood: "angry",
    context: "workout",
    atmosphere: "intense",
  },
];

for (const scenario of scenarios) {
  test(`interprets: ${scenario.description}`, async () => {
    const result = await deterministicService.interpret(scenario.description);

    assert.equal(result.primaryMood, scenario.primaryMood);
    assert.equal(result.context, scenario.context);
    assert.equal(result.source, "deterministic");
    if (scenario.secondaryMood) {
      assert.equal(result.secondaryMood, scenario.secondaryMood);
    }
    if (scenario.atmosphere) {
      assert.ok(result.atmosphere.includes(scenario.atmosphere));
    }
  });
}

test("asks for clarification when the description has no recognized cues", async () => {
  const result = await deterministicService.interpret("I'm not sure yet.");

  assert.equal(result.isAmbiguous, true);
  assert.equal(result.primaryMood, "unspecified");
  assert.equal(result.energyLevel, null);
  assert.equal(result.valence, null);
  assert.ok(result.clarifyingQuestion);
});

test("rejects empty and overlong input instead of falling back", async () => {
  await assert.rejects(
    deterministicService.interpret("   "),
    MoodInputValidationError,
  );
  await assert.rejects(
    deterministicService.interpret("a".repeat(1001)),
    MoodInputValidationError,
  );
});

test("uses the deterministic provider when OpenAI credentials are unavailable", () => {
  const originalWarn = console.warn;
  console.warn = () => undefined;

  try {
    const provider = createMoodInterpretationProvider({
      selection: "openai",
      apiKey: undefined,
    });
    assert.equal(provider.kind, "deterministic");
  } finally {
    console.warn = originalWarn;
  }
});

test("marks low-confidence provider output ambiguous", async () => {
  const profile: MoodProfile = {
    primaryMood: "peaceful",
    secondaryMood: null,
    energyLevel: 0.2,
    valence: 0.6,
    atmosphere: [],
    context: "unspecified",
    suggestedGenres: ["ambient"],
    userIntent: "mood-based listening",
    confidence: 0.3,
    isAmbiguous: false,
    clarifyingQuestion: null,
  };
  const provider: MoodInterpretationProvider = {
    kind: "llm",
    interpret: async () => profile,
  };
  const result = await new MoodInterpretationService(provider).interpret(
    "Something peaceful, I think.",
  );

  assert.equal(result.source, "llm");
  assert.equal(result.isAmbiguous, true);
  assert.ok(result.clarifyingQuestion);
});

test("uses the deterministic provider when the LLM fails", async () => {
  const failingProvider: MoodInterpretationProvider = {
    kind: "llm",
    interpret: async () => {
      throw new Error("provider unavailable");
    },
  };
  const service = new MoodInterpretationService(
    failingProvider,
    deterministic,
  );
  const originalWarn = console.warn;
  const warnings: unknown[][] = [];
  console.warn = (...args: unknown[]) => warnings.push(args);

  try {
    const result = await service.interpret("peaceful music for reading");
    assert.equal(result.source, "deterministic");
    assert.equal(result.primaryMood, "peaceful");
    assert.equal(warnings.length, 1);
  } finally {
    console.warn = originalWarn;
  }
});

test("rejects invalid structured provider output and falls back", async () => {
  const invalidProvider: MoodInterpretationProvider = {
    kind: "llm",
    interpret: async () => JSON.parse("{}"),
  };
  const service = new MoodInterpretationService(invalidProvider, deterministic);
  const originalWarn = console.warn;
  console.warn = () => undefined;

  try {
    const result = await service.interpret("upbeat music for a workout");
    assert.equal(result.source, "deterministic");
    assert.equal(result.context, "workout");
  } finally {
    console.warn = originalWarn;
  }
});
