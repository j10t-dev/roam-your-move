import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { RequestId } from "@earendil-works/pi-roam/v1";
import { asksOf } from "../work-now.ts";

const ids = (...names: string[]) => names as RequestId[];
/** In no order, as they were noted; their names are in order of time. */
const TRIES = ids("5", "1", "3", "2", "4");

describe("when the person is asked about a piece of work", () => {
	for (const { what, questions, coming = [], asks } of [
		{ what: "nothing open", questions: [], asks: undefined },
		{ what: "a decision", questions: ["9"], asks: "your turn" },
		{ what: "one of the three things to try that waited longest", questions: ["3"], asks: "your turn" },
		{ what: "a thing to try after those", questions: ["4"], asks: "asked later" },
		{
			what: "a thing to try that moves up, as one before it waits for a print",
			questions: ["4"],
			coming: ["2"],
			asks: "your turn",
		},
		{ what: "a question that waits for a print", questions: ["2"], coming: ["2"], asks: "coming up" },
		{ what: "one for later and one for now", questions: ["5", "9"], asks: "your turn" },
	])
		it(`GIVEN ${what} WHEN an agent looks THEN it stands as ${asks}`, () => {
			assert.equal(asksOf(ids(...questions), { coming: new Set(ids(...coming)), tries: TRIES }), asks);
		});
});
