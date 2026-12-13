import assert from "node:assert/strict";
import test from "node:test";
import { escapeCsvCell } from "@/utils/csv";

test("CSV cells quote and escape embedded quotes", () => {
  assert.equal(escapeCsvCell('Track "title"'), '"Track ""title"""');
});

test("CSV cells neutralize spreadsheet formulas and leading controls", () => {
  for (const value of [
    "=1+1",
    " +SUM(A1:A2)",
    "\t=1+1",
    "\r=1+1",
    "\n=1+1",
    "\uFEFF=1+1",
  ]) {
    assert.equal(
      escapeCsvCell(value),
      `"\'${value}"`,
      `expected ${JSON.stringify(value)} to be neutralized`,
    );
  }
});

test("CSV cells preserve ordinary metadata as text", () => {
  assert.equal(
    escapeCsvCell("Ambient, instrumental"),
    '"Ambient, instrumental"',
  );
});
