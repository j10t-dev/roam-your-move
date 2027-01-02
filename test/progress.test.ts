import assert from "node:assert/strict";
import { it } from "node:test";
import { progressOf } from "../progress.ts";

for (const [said, line, count] of [
	["3 of 5: testing at phone size", "Testing at phone size", "3 of 5"],
	["Testing at phone size", "Testing at phone size", undefined],
	["3 of 5", "", "3 of 5"],
	["3 of 5 - drawing\nmore", "Drawing", "3 of 5"],
	["2 offers came in", "2 offers came in", undefined],
] as const)
	it(`GIVEN ${JSON.stringify(said)} WHEN read THEN it is at ${JSON.stringify(line)}, ${count ?? "with no count"}`, () => {
		assert.deepEqual(progressOf(said), { line, count });
	});
