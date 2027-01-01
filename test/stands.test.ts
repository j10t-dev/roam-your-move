import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { epochOf, type RequestId, type SessionId } from "@earendil-works/pi-roam/v1";
import { boardOf } from "../board.ts";
import type { Doing } from "../creature.ts";
import { firstWaiting, standsOf } from "../stands.ts";
import { type Asked, LONG_MS, type Thread } from "../threads.ts";

const NOW = 1_800_000_000_000;
const id = (name: string) => name as SessionId;

function thread(name: string, state: Thread["state"], more: Partial<Thread> = {}): Thread {
	const at = epochOf(NOW - 60_000);
	return { session: id(name), name, touchedAt: at, since: at, state, settled: false, unread: false, ...more };
}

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

function stands(
	threads: readonly Thread[],
	{
		asked = [],
		chief,
		doings = {},
	}: { asked?: readonly Asked[]; chief?: Thread; doings?: Record<string, Doing> } = {},
) {
	const all = chief?.state === "failed" ? [...threads, chief] : threads;
	const board = boardOf({ threads: all, asked, work: [] }, NOW);
	return Object.fromEntries(standsOf({ board, threads, chief, doings }));
}

describe("how a chat stands", () => {
	it("GIVEN a chat that asks twice and failed too WHEN read THEN it asks, with the question that waited longest", () => {
		const found = stands([thread("a", "failed")], {
			asked: [question("a", "Second?", 1), question("a", "First?", 9)],
		});

		assert.deepEqual(found.a, { pose: "asks", calls: "asks", line: { kind: "question", text: "First?" } });
	});

	it("GIVEN a failed chat WHEN read THEN it says why", () => {
		const found = stands([thread("a", "failed", { reason: "no_model" })]);

		assert.deepEqual(found.a, { pose: "failed", calls: "failed", line: { kind: "failure", reason: "no_model" } });
	});

	it("GIVEN chats at work WHEN read THEN each stands by what it was last seen doing, and one nobody saw just works", () => {
		const found = stands([thread("a", "working"), thread("b", "working")], { doings: { a: "reading" } });

		assert.deepEqual(found, {
			a: { pose: "reading", calls: undefined, line: { kind: "doing", doing: "reading" } },
			b: { pose: "running", calls: undefined, line: { kind: "doing", doing: undefined } },
		});
	});

	it("GIVEN a chat at one job for 90 minutes WHEN read THEN it still works, and needs the person", () => {
		const found = stands([thread("a", "working", { since: epochOf(NOW - LONG_MS) })], { doings: { a: "writing" } });

		assert.deepEqual(found.a, {
			pose: "writing",
			calls: "long",
			line: { kind: "long", since: epochOf(NOW - LONG_MS) },
		});
	});

	it("GIVEN chats at rest WHEN read THEN only an unread one that isn't settled has something for the person", () => {
		const found = stands([
			thread("unread", "resting", { unread: true }),
			thread("read", "resting"),
			thread("settled", "resting", { unread: true, settled: true }),
		]);

		const poses = Object.entries(found).map(([name, { pose, line }]) => [name, pose, line]);
		assert.deepEqual(poses, [
			["unread", "finished", undefined],
			["read", "resting", undefined],
			["settled", "resting", undefined],
		]);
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

describe("how the main chat stands", () => {
	const others = [thread("a", "working"), thread("b", "resting"), thread("c", "failed")];

	it("GIVEN it rests while others work WHEN read THEN it shows them", () => {
		const found = stands(others, { chief: thread("main", "resting") });

		assert.deepEqual(found.main, { pose: "helpers", calls: undefined, line: undefined });
	});

	it("GIVEN it asks itself WHEN read THEN its question comes before the others", () => {
		const found = stands(others, { chief: thread("main", "resting"), asked: [question("main", "Which?")] });

		assert.deepEqual(found.main, { pose: "asks", calls: "asks", line: { kind: "question", text: "Which?" } });
	});

	it("GIVEN nothing goes on WHEN read THEN it rests, with nothing said", () => {
		const found = stands([thread("b", "resting")], { chief: thread("main", "resting") });

		assert.deepEqual(found.main, { pose: "resting", calls: undefined, line: undefined });
	});
});

describe("the chat to go to first", () => {
	const first = (threads: readonly Thread[], asked: readonly Asked[] = []) =>
		firstWaiting(boardOf({ threads, asked, work: [] }, NOW))?.session;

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
