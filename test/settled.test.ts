import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { epochOf } from "@earendil-works/pi-roam/v1";
import type { RowStatus } from "@earendil-works/pi-roam/v1/web/sessions";
import { isSettled } from "../settled.ts";

const AT = epochOf(1_800_000_000_000);
const LATER = epochOf(AT + 1);

function row(attention: RowStatus["attention"], marks: RowStatus["marks"] = {}): RowStatus {
	return {
		attention,
		summary: null,
		marks: { "j10t.settled.settled": true, "j10t.settled.settled-up-to": AT, ...marks },
	};
}

describe("whether a thread is settled", () => {
	for (const { what, status, touchedAt, settled } of [
		{ what: "one settled at its last message", status: row("none"), touchedAt: AT, settled: true },
		{ what: "one with a message since", status: row("none"), touchedAt: LATER, settled: false },
		{ what: "one at work again", status: row("working"), touchedAt: AT, settled: false },
		{ what: "one that failed after it was settled", status: row("failed"), touchedAt: AT, settled: false },
		{
			what: "one settled as failed",
			status: row("failed", { "j10t.your-move.settled-as-failed": AT }),
			touchedAt: AT,
			settled: true,
		},
	])
		it(`GIVEN ${what} WHEN asked THEN it is ${settled ? "settled" : "not settled"}`, () => {
			assert.equal(isSettled(status, touchedAt), settled);
		});
});
