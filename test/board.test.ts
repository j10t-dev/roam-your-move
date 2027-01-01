import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { epochOf, type RequestId, type SessionId } from "@earendil-works/pi-roam/v1";
import { type Board, boardOf, needsYou } from "../board.ts";
import type { Work } from "../contract.ts";
import type { Asked, Thread } from "../threads.ts";

const AT = epochOf(1_800_000_000_000);

function chat(name: string, state: Thread["state"] = "resting", settled = false): Thread {
	return { session: name as SessionId, name, touchedAt: AT, since: AT, state, settled, unread: false };
}
function work(id: string, chats: readonly string[], more: Partial<Work> = {}): Work {
	return { id, title: id, note: "", standing: { kind: "open" }, chats: chats as SessionId[], questions: [], ...more };
}
function question(from: string, id = `${from}?`, text = "Which?", at = AT): Asked {
	return {
		request: id as RequestId,
		session: from as SessionId,
		asker: from,
		text,
		at,
		message: undefined,
	};
}

/** Each part of the board by names alone: a piece of work's, or `chat:` and the chat's. */
function parts({ asked, held, failed, long, going, others, inUse, onHold, finished, done }: Board) {
	const named = ({ work, thread }: { readonly work: Work | undefined; readonly thread: Thread }) =>
		work?.id ?? `chat:${thread.name}`;
	const ids = (list: readonly Work[]) => list.map(({ id }) => id);
	return {
		asked: asked.map(({ asked, work }) => work?.id ?? `chat:${asked.asker}`),
		held: held.map(({ asked, work }) => work?.id ?? `chat:${asked.asker}`),
		failed: failed.map(named),
		long: long.map(named),
		going: going.map(({ work, thread }) => `${work.id}${thread === undefined ? ", nobody on it" : ""}`),
		others: others.map(({ name }) => name),
		inUse: ids(inUse),
		onHold: ids(onHold),
		finished: finished.map(({ name }) => name),
		done: ids(done),
	};
}
const EMPTY = {
	asked: [],
	held: [],
	failed: [],
	long: [],
	going: [],
	others: [],
	inUse: [],
	onHold: [],
	finished: [],
	done: [],
};
const DONE = { kind: "done", by: "person", at: AT } as const;

describe("the board of work and chats", () => {
	for (const { what, threads = [], asked = [], list = [], board } of [
		{
			what: "open work, one with a chat at it and one without",
			threads: [chat("A", "working"), chat("B")],
			list: [work("a", ["A"]), work("b", ["B"]), work("c", [])],
			board: { going: ["a", "b, nobody on it", "c, nobody on it"] },
		},
		{
			what: "a question from the chat of one piece of work",
			threads: [chat("A")],
			asked: [question("A")],
			list: [work("a", ["A"], { standing: { kind: "in-use" }, questions: ["A?" as RequestId] })],
			board: { asked: ["a"] },
		},
		{
			what: "a question nobody tied to work, though its chat does one piece",
			threads: [chat("A")],
			asked: [question("A")],
			list: [work("a", ["A"])],
			board: { asked: ["chat:A"], going: ["a, nobody on it"] },
		},
		{
			what: "a question from a chat with two, which says which it is about",
			threads: [chat("Mail")],
			asked: [question("Mail", "q")],
			list: [work("gmail", ["Mail"]), work("proton", ["Mail"], { questions: ["q" as RequestId] })],
			board: { asked: ["proton"], going: ["gmail, nobody on it"] },
		},
		{
			what: "a question from a chat with two, which doesn't say",
			threads: [chat("Mail")],
			asked: [question("Mail")],
			list: [work("gmail", ["Mail"]), work("proton", ["Mail"])],
			board: { asked: ["chat:Mail"], going: ["gmail, nobody on it", "proton, nobody on it"] },
		},
		{
			what: "the coordinator's question about another chat's work",
			threads: [chat("A", "working")],
			asked: [question("Coordinator", "q")],
			list: [work("a", ["A"], { questions: ["q" as RequestId] })],
			board: { asked: ["a"], others: ["A"] },
		},
		{
			what: "work whose chat failed",
			threads: [chat("A", "failed")],
			list: [work("a", ["A"])],
			board: { failed: ["a"] },
		},
		{
			what: "work of three chats, one failed, one at work and one at rest",
			threads: [chat("A", "failed"), chat("B", "working"), chat("C")],
			list: [work("a", ["A", "B", "C"])],
			board: { failed: ["a"], others: ["B"], finished: ["C"] },
		},
		{
			what: "work that is put off, in use or done",
			threads: [chat("A"), chat("B"), chat("C"), chat("D")],
			list: [
				work("parked", ["A"], { standing: { kind: "parked" } }),
				work("waiting", ["B"], { standing: { kind: "waiting", for: "a part" } }),
				work("used", ["C"], { standing: { kind: "in-use" } }),
				work("done", ["D"], { standing: DONE }),
			],
			board: {
				going: ["waiting, nobody on it"],
				onHold: ["parked"],
				inUse: ["used"],
				done: ["done"],
				finished: ["D"],
			},
		},
		{
			what: "chats without work, one of them settled",
			threads: [chat("busy", "working"), chat("rested"), chat("gone", "resting", true)],
			board: { others: ["busy"], finished: ["rested"] },
		},
		{
			what: "work put off whose chat works all the same",
			threads: [chat("A", "working")],
			list: [work("a", ["A"], { standing: { kind: "parked" } })],
			board: { onHold: ["a"], others: ["A"] },
		},
	])
		it(`GIVEN ${what} WHEN the board is made THEN each stands where the person looks for it`, () => {
			assert.deepEqual(parts(boardOf({ threads, asked, work: list }, AT)), { ...EMPTY, ...board });
		});

	it("GIVEN five things to try, asked one after the other, and a decision WHEN the board is made THEN the three that waited longest are asked, and the others wait, each in one place", () => {
		const tries = ["one", "two", "three", "four", "five"].map((name, i) =>
			question(name, `${name}?`, `Try it: ${name}`, epochOf(AT + i)),
		);
		const decision = question("decision", "decision?", "Which?", epochOf(AT + 9));
		const four = work("4", ["four"], { standing: { kind: "in-use" }, questions: ["four?" as RequestId] });
		const threads = [...tries, decision].map(({ asker }) => chat(asker));

		const board = boardOf({ threads, asked: [decision, ...tries.toReversed()], work: [four] }, AT);

		assert.deepEqual(parts(board), {
			...EMPTY,
			asked: ["chat:one", "chat:two", "chat:three", "chat:decision"],
			held: ["4", "chat:five"],
		});
		assert.equal(needsYou(board), 4);
	});

	it("GIVEN work done one after the other WHEN the board is made THEN the last done is first", () => {
		const list = [
			work("first", [], { standing: DONE }),
			work("last", [], { standing: { ...DONE, at: epochOf(AT + 1) } }),
		];

		assert.deepEqual(parts(boardOf({ threads: [], asked: [], work: list }, AT)).done, ["last", "first"]);
	});
});
