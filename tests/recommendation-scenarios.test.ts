import assert from "node:assert/strict";
import test from "node:test";
import { recommendationEvaluationQueries } from "../scripts/recommendation-evaluation-queries";
import { DeterministicMoodInterpretationProvider } from "@/services/mood/deterministic-mood-interpretation-provider";

const interpreter = new DeterministicMoodInterpretationProvider();

for (const scenario of recommendationEvaluationQueries) {
  test(`interprets recommendation scenario: ${scenario.query}`, async () => {
    const profile = await interpreter.interpret(scenario.query);
    assert.equal(profile.primaryMood, scenario.primaryMood);
    assert.equal(profile.context, scenario.context);
  });
}
