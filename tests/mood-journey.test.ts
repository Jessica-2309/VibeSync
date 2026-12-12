import assert from "node:assert/strict";
import test from "node:test";
import type { MoodInterpretation } from "@/lib/mood/schema";
import { createMoodJourneyPhases } from "@/services/recommendation/mood-journey-phases";

const rainyEvening: MoodInterpretation = {
  primaryMood: "peaceful",
  secondaryMood: "nostalgic",
  energyLevel: 0.25,
  valence: 0.42,
  atmosphere: ["rainy", "late-night"],
  context: "relaxation",
  suggestedGenres: ["ambient", "indie"],
  userIntent: "relaxation",
  confidence: 0.86,
  isAmbiguous: false,
  clarifyingQuestion: null,
  source: "deterministic",
};

test("journey phases form a mood-aware arc with targeted energy progression", () => {
  const phases = createMoodJourneyPhases(
    "A peaceful rainy evening after a long week",
    rainyEvening,
  );
  assert.deepEqual(phases.map(({ title }) => title), [
    "Unwind",
    "Reflect",
    "Immerse",
    "Restore",
  ]);
  assert.ok(phases[0]!.targetEnergy < phases[1]!.targetEnergy);
  assert.ok(phases[1]!.targetEnergy < phases[2]!.targetEnergy);
  assert.ok(phases[2]!.targetEnergy < phases[3]!.targetEnergy);
  assert.equal(phases[1]!.profile.primaryMood, "nostalgic");
  assert.equal(phases[2]!.profile.primaryMood, "peaceful");
  assert.ok(phases.every(({ profile }) => profile.context === "relaxation"));
  assert.ok(phases.every(({ profile }) => profile.suggestedGenres.includes("ambient")));
});

test("phase embedding prompts retain the actual user scene and phase intent", () => {
  const query = "Rain outside while I unwind with quiet music";
  const phases = createMoodJourneyPhases(query, rainyEvening);
  assert.ok(phases.every(({ query: phaseQuery }) => phaseQuery.includes(query)));
  assert.match(phases[0]!.query, /Unwind phase/);
  assert.match(phases[1]!.query, /nostalgic/);
  assert.match(phases[2]!.query, /dreamy/);
  assert.match(phases[3]!.query, /warm/);
});

test("energetic journeys ease in, build toward their anchor, then resolve", () => {
  const profile: MoodInterpretation = {
    ...rainyEvening,
    primaryMood: "upbeat",
    energyLevel: 0.9,
    valence: 0.85,
    context: "workout",
  };
  const phases = createMoodJourneyPhases("Upbeat gym workout", profile);
  assert.ok(phases[0]!.targetEnergy < phases[1]!.targetEnergy);
  assert.ok(phases[1]!.targetEnergy < phases[2]!.targetEnergy);
  assert.ok(phases[3]!.targetEnergy < phases[2]!.targetEnergy);
  assert.equal(phases[2]!.profile.primaryMood, "upbeat");
  assert.ok(phases.every(({ profile: phase }) => phase.context === "workout"));
});
