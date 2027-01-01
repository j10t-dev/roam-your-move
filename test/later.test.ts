import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { epochOf, type RequestId } from "@earendil-works/pi-roam/v1";
import { isComing, momentOf, withLater, withoutLater } from "../later.ts";

const NOW = epochOf(1_800_000_000_000);
const inMinutes = (minutes: number) => epochOf(NOW + minutes * 60_000);
const FIT = { question: "fit" as RequestId, at: inMinutes(60), until: "Plate F is printed" };
const PAINT = { question: "paint" as RequestId, at: inMinutes(90), until: "the paint is here" };

describe("a question the person can't act on yet", () => {
	it("GIVEN one put off WHEN its time moves THEN the new time and reason count, and the other stays", () => {
		const moved = { ...FIT, at: inMinutes(120), until: "the second try is printed" };

		assert.deepEqual(withLater([FIT, PAINT], moved, NOW), [PAINT, moved]);
	});

	it("GIVEN a time that is past WHEN put off THEN it is refused, and says what to do", () => {
		assert.throws(() => withLater([], { ...FIT, at: inMinutes(-1) }, NOW), /past/);
	});

	it("GIVEN one put off WHEN it is ready, and again THEN it is put off no longer", () => {
		const left = withoutLater([FIT, PAINT], FIT.question);

		assert.deepEqual(left, [PAINT]);
		assert.deepEqual(withoutLater(left, FIT.question), [PAINT]);
	});

	it("GIVEN one put off WHEN its time comes with no word from the agent THEN it is the person's", () => {
		assert.deepEqual([isComing(FIT, inMinutes(59)), isComing(FIT, inMinutes(60))], [true, false]);
	});
});

describe("a time as an agent writes it", () => {
	for (const text of ["2027-01-15T09:00Z", "2027-01-15T10:00:00+01:00"])
		it(`GIVEN ${text} WHEN read THEN it is that moment`, () => {
			assert.equal(momentOf(text), Date.UTC(2027, 0, 15, 9));
		});

	for (const text of ["2027-01-15T09:00", "23:00", "tonight"])
		it(`GIVEN ${text} WHEN read THEN it is refused, as nobody knows whose clock that is`, () => {
			assert.throws(() => momentOf(text), /2027-01-01T23:00Z/);
		});
});
