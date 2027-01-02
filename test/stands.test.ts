import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { epochOf, NO_TIME, type RequestId, type SessionId } from "@earendil-works/pi-roam/v1";
import { boardOf } from "../board.ts";
import type { Step } from "../contract.ts";
import type { Doing } from "../creature.ts";
import { firstWaiting, standsOf } from "../stands.ts";
import { type Asked, LONG_MS, type Thread } from "../threads.ts";

const NOW = 1_800_000_000_000;
const id = (name: string) => name as SessionId;

function thread(name: string, state: Thread["state"], more: Partial<Thread> = {}): Thread {
	const at = epochOf(NOW - 60_000);
	return { session: id(name), name, touchedAt: at, since: at, state, settled: false, unread: false, ...more };
}

const step = (doing: Doing, minutesAgo: number): Step => ({ doing, at: epochOf(NOW - minutesAgo * 60_000) });

function question(session: string, text: string, minutesAgo = 1): Asked {
	const at = epochOf(NOW - minutesAgo * 60_000);
	return {
		request: `${session} ${text}` as RequestId,
		session: id(session),
		asker: session,
		message: undefined,
		text,
		at,
	};
}

function stands(threads: readonly Thread[], { asked = [], chief }: { asked?: readonly Asked[]; chief?: Thread } = {}) {
	const all = chief?.state === "failed" ? [...threads, chief] : threads;
	const board = boardOf(
		{ threads: all, asked, work: [], later: [], said: [], snoozes: [], news: [], seenUpTo: NO_TIME },
		NOW,
	);
	return Object.fromEntries(standsOf({ board, threads, chief }));
}

describe("how a chat stands", () => {
	it("GIVEN a chat that asks twice and failed too WHEN read THEN it asks, with the question that waited longest", () => {
		const found = stands([thread("a", "failed")], {
			asked: [question("a", "Second?", 1), question("a", "First?", 9)],
		});

		assert.deepEqual(found.a, { doing: undefined, calls: "asks", line: { kind: "question", text: "First?" } });
	});

	it("GIVEN a failed chat WHEN read THEN it says why", () => {
		const found = stands([thread("a", "failed", { reason: "no_model" })]);

		assert.deepEqual(found.a, { doing: undefined, calls: "failed", line: { kind: "failure", reason: "no_model" } });
	});

	it("GIVEN chats at work WHEN read THEN each stands by what it was last seen doing, and one nobody saw just works", () => {
		const found = stands([thread("a", "working", { step: step("reading", 1) }), thread("b", "working")]);

		assert.deepEqual(found, {
			a: { doing: "reading", calls: undefined, line: { kind: "doing", doing: "reading" } },
			b: { doing: "running", calls: undefined, line: { kind: "doing", doing: undefined } },
		});
	});

	it("GIVEN a chat at one job for 90 minutes, its last step long ago WHEN read THEN it still works, and needs the person", () => {
		const since = epochOf(NOW - LONG_MS);
		const last = step("writing", 40);

		const found = stands([thread("a", "working", { since, step: last })]);

		assert.deepEqual(found.a, { doing: "writing", calls: "long", line: { kind: "long", since, step: last } });
	});

	it("GIVEN more things to try than are asked at once WHEN read THEN the chat whose turn hasn't come doesn't call", () => {
		const names = ["a", "b", "c", "d"];
		const asked = names.map((name, at) => question(name, "Try it: the thing", 9 - at));

		const found = stands(
			names.map((name) => thread(name, "resting")),
			{ asked },
		);

		assert.deepEqual(
			names.map((name) => found[name]?.calls),
			["asks", "asks", "asks", undefined],
		);
	});
});

it("GIVEN a main chat that asks WHEN read THEN it stands as any other", () => {
	const found = stands([thread("a", "working")], {
		chief: thread("main", "resting"),
		asked: [question("main", "Which?")],
	});

	assert.deepEqual(found.main, { doing: undefined, calls: "asks", line: { kind: "question", text: "Which?" } });
});

describe("the chat to go to first", () => {
	const first = (threads: readonly Thread[], asked: readonly Asked[] = []) =>
		firstWaiting(
			boardOf({ threads, asked, work: [], later: [], said: [], snoozes: [], news: [], seenUpTo: NO_TIME }, NOW),
		)?.session;

	it("GIVEN several questions and a failure WHEN looked for THEN it is the chat whose question waited longest", () => {
		const threads = [thread("a", "failed"), thread("b", "resting"), thread("c", "resting")];

		assert.equal(first(threads, [question("b", "New?", 1), question("c", "Old?", 9)]), "c");
	});

	it("GIVEN a question no chat shows WHEN looked for THEN the next one's chat is taken", () => {
		const asked = [{ ...question("a", "From a place?", 9), session: undefined }, question("b", "Here?", 1)];

		assert.equal(first([thread("b", "resting")], asked), "b");
	});

	it("GIVEN no question WHEN looked for THEN a failed chat comes before one at a job for long, and else there is none", () => {
		const long = thread("long", "working", { since: epochOf(NOW - LONG_MS) });

		assert.deepEqual(
			[first([long, thread("failed", "failed")]), first([long]), first([thread("a", "resting")])],
			["failed", "long", undefined],
		);
	});
});
