// What the coordinator reads of work the person added or moved.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Work } from "../contract.ts";
import { isShort, purposeOf } from "../progress.ts";
import { addedText, orderText } from "../tell.ts";

const work = (id: string, kind: "open" | "parked" = "open"): Work => ({
	id,
	title: id.toUpperCase(),
	note: "",
	standing: { kind },
	chats: [],
	questions: [],
});

describe("a new order of the work", () => {
	const before = [work("a"), work("b"), work("c")];

	it("GIVEN work moved to the top WHEN told THEN it names what comes first", () => {
		const text = orderText(before, [work("c"), work("a"), work("b")]);
		assert.match(text ?? "", /begin it if nobody is on it.*\n1\. C \(c\)\n2\. A \(a\)\n3\. B \(b\)/);
	});

	for (const { what, now } of [
		{ what: "moved and moved back", now: before },
		{ what: "only added to", now: [work("new"), ...before] },
		{ what: "put off", now: [work("a"), work("b", "parked"), work("c")] },
	])
		it(`GIVEN work ${what} WHEN told THEN there is nothing to say`, () => {
			assert.equal(orderText(before, now), undefined);
		});
});

it("GIVEN work the person added WHEN told THEN it says what to do with it, as no prompt does", () => {
	assert.match(addedText(work("a")), /"A".+\(id: a\).+Take it at once.+`chats`.+say what it waits for/);
});

describe("what stands under a name", () => {
	for (const { line, short } of [
		{ line: "See at once where a drawing goes", short: true },
		{ line: "3D prints: see, in one place, what is next", short: false },
		{ line: "Your printer – and what you made with it", short: true },
		{ line: "", short: true },
	])
		it(`GIVEN "${line}" WHEN counted THEN it ${short ? "may" : "may not"} stand there`, () => {
			assert.equal(isShort(line), short);
		});

	it("GIVEN a note of several lines WHEN read THEN the first says what it is for", () => {
		assert.equal(purposeOf("Room for books \nOak."), "Room for books");
	});
});
