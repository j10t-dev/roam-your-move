import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { epochOf, type RequestId, type SessionId } from "@earendil-works/pi-roam/v1";
import type { Work } from "../contract.ts";
import { afterAnswer, sizesOfAsked, withChange, withoutWork, withQuestion, withSaid } from "../work-list.ts";

const AT = epochOf(1_000);
const BY = { by: "agent", at: AT } as const;
const CHAT = "chat" as SessionId;
const ASKED = "asked" as RequestId;

function work(id: string, more: Partial<Work> = {}): Work {
	return { id, title: id, note: "", standing: { kind: "open" }, chats: [], questions: [], ...more };
}
const inUse = { kind: "in-use" } as const;
const DONE = { kind: "done", by: "agent", at: AT } as const;
const ids = (list: readonly Work[]) => list.map(({ id }) => id);

describe("changing the work", () => {
	it("GIVEN open and done work WHEN something is added THEN it is open and last before what is done", () => {
		const list = withChange([work("a"), work("z", { standing: DONE })], { id: "b", title: "New" }, BY);

		assert.deepEqual(list, [work("a"), work("b", { title: "New" }), work("z", { standing: DONE })]);
	});

	it("GIVEN a piece of work WHEN one field is changed THEN only that one is", () => {
		const before = work("a", { note: "Read me", chats: [CHAT], questions: [ASKED] });

		assert.deepEqual(withChange([before], { id: "a", title: "Better" }, BY), [{ ...before, title: "Better" }]);
	});

	it("GIVEN done work standing first WHEN something is added THEN it comes after all that is open, not before it", () => {
		const list = withChange([work("a", { standing: DONE }), work("b"), work("c")], { id: "new", title: "New" }, BY);

		assert.deepEqual(ids(list), ["a", "b", "c", "new"]);
	});

	it("GIVEN work done by the person's word WHEN an agent calls it done too THEN it stays their word", () => {
		const said = work("a", { standing: { kind: "done", by: "person", at: epochOf(1) } });

		assert.deepEqual(withChange([said], { id: "a", standing: "done" }, BY), [said]);
	});

	it("GIVEN a question noted on one piece of work WHEN it is said to be about another THEN it is about that alone", () => {
		const list = withChange([work("a", { questions: [ASKED] }), work("b")], { id: "b", question: ASKED }, BY);

		assert.deepEqual(
			list.map(({ questions }) => questions),
			[[], [ASKED]],
		);
	});

	for (const { change, order } of [
		{ change: { id: "c", before: "a" }, order: ["c", "a", "b"] },
		{ change: { id: "a", after: "b" }, order: ["b", "a", "c"] },
		{ change: { id: "a", before: "a" }, order: ["a", "b", "c"] },
	])
		it(`GIVEN a, b and c WHEN changed with ${JSON.stringify(change)} THEN they stand as ${order}`, () => {
			assert.deepEqual(ids(withChange([work("a"), work("b"), work("c")], change, BY)), order);
		});

	for (const { change, standing } of [
		{ change: { standing: "parked" }, standing: { kind: "parked" } },
		{ change: { waitsFor: "the printer" }, standing: { kind: "waiting", for: "the printer" } },
		{ change: { standing: "done" }, standing: DONE },
	] as const)
		it(`GIVEN open work WHEN changed with ${JSON.stringify(change)} THEN it stands as ${standing.kind}`, () => {
			assert.deepEqual(withChange([work("a")], { id: "a", ...change }, BY)[0]!.standing, standing);
		});

	for (const { what, change, says } of [
		{ what: "a new id without a title", change: { id: "b" }, says: /title/ },
		{ what: "a place beside work that isn't there", change: { id: "a", before: "x" }, says: /no work "x"/ },
	])
		it(`GIVEN ${what} WHEN changed THEN it is refused and says why`, () => {
			assert.throws(() => withChange([work("a")], change, BY), says);
		});

	it("GIVEN work WHEN it is removed THEN the rest stays, and removing it again is refused", () => {
		const left = withoutWork([work("a"), work("b")], "a");

		assert.deepEqual(ids(left), ["b"]);
		assert.throws(() => withoutWork(left, "a"), /no work "a"/);
	});
});

describe("a question about the work", () => {
	it("GIVEN a more recent answer WHEN an older one arrives late THEN the latest words stay", () => {
		const recent = { work: "lid", at: AT, words: "Walnut" };
		assert.deepEqual(withSaid([recent], { work: "lid", at: epochOf(900), words: "Oak" }), [recent]);
	});

	it("GIVEN sizes of a question that stands and of one that is over WHEN the list is gone through THEN only the first is kept", () => {
		const list = [work("a", { questions: [ASKED] }), work("b")];

		assert.deepEqual(sizesOfAsked({ [ASKED]: 2, over: 3 }, list), { [ASKED]: 2 });
	});

	it("GIVEN a chat with one piece of work left WHEN it asks THEN the question is about that", () => {
		const list = [work("old", { chats: [CHAT], standing: DONE }), work("new", { chats: [CHAT] })];

		assert.deepEqual(
			withQuestion(list, CHAT, ASKED).map(({ questions }) => questions),
			[[], [ASKED]],
		);
	});

	it("GIVEN a chat with two pieces of work left WHEN it asks THEN nobody guesses which", () => {
		const list = [work("gmail", { chats: [CHAT] }), work("proton", { chats: [CHAT] })];

		assert.deepEqual(withQuestion(list, CHAT, ASKED), list);
	});

	it("GIVEN two questions about one piece of work WHEN the first is answered THEN that answer counts, and the second is still open", () => {
		const second = "second" as RequestId;
		const list = withQuestion([work("a", { chats: [CHAT], standing: inUse, questions: [ASKED] })], CHAT, second);

		const [after] = afterAnswer(list, { question: ASKED, answer: "It's good" }, AT);

		assert.deepEqual([after?.standing.kind, after?.questions], ["done", [second]]);
	});

	it("GIVEN work still being built WHEN its mock-up is said to be good THEN the work isn't done", () => {
		const list = [work("a", { questions: [ASKED] })];

		assert.deepEqual(afterAnswer(list, { question: ASKED, answer: "It's good" }, AT), [work("a")]);
	});

	for (const { answer, standing } of [
		{ answer: "It's good\nThen: it is settled and done.", standing: { kind: "done", by: "person", at: AT } },
		{ answer: "It’s good", standing: { kind: "done", by: "person", at: AT } },
		{ answer: "Something's not right\nThen: it goes back to work.", standing: { kind: "open" } },
		{ answer: "It's good, but the button is too small", standing: inUse },
		{ answer: "The blue one", standing: inUse },
		{ answer: undefined, standing: inUse },
	] as const)
		it(`GIVEN work in use WHEN the answer is ${JSON.stringify(answer)} THEN it stands as ${standing.kind}, and the question is over`, () => {
			const list = [work("a", { standing: inUse, questions: [ASKED] }), work("b")];

			assert.deepEqual(afterAnswer(list, { question: ASKED, answer }, AT), [work("a", { standing }), work("b")]);
		});
});
