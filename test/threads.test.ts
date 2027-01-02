import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { epochOf, type RequestId, type SessionId } from "@earendil-works/pi-roam/v1";
import { type Asked, LONG_MS, partsOf, QUIET_MS, type Thread } from "../threads.ts";

const NOW = 1_800_000_000_000;

function thread(name: string, state: Thread["state"], minutesAgo: number, more: Partial<Thread> = {}): Thread {
	const touchedAt = epochOf(NOW - minutesAgo * 60_000);
	return {
		session: name as SessionId,
		name,
		touchedAt,
		since: touchedAt,
		state,
		settled: false,
		unread: false,
		isWatched: false,
		...more,
	};
}

function question(session: string, minutesAgo: number): Asked {
	const at = epochOf(NOW - minutesAgo * 60_000);
	const request = `${session}?` as RequestId;
	return { request, session: session as SessionId, asker: session, text: "Which?", at, message: undefined };
}

/** The parts by name alone. */
function names(threads: readonly Thread[], asked: readonly Asked[] = []) {
	const parts = partsOf(threads, asked, NOW);
	const named = (list: readonly Thread[]) => list.map(({ name }) => name);
	return {
		asked: parts.asked.map(({ asker }) => asker),
		failed: named(parts.failed),
		long: named(parts.long),
		working: named(parts.working),
		finished: named(parts.finished),
		needsYou: parts.asked.length + parts.failed.length + parts.long.length,
	};
}

const NOTHING = { asked: [], failed: [], long: [], working: [], finished: [], needsYou: 0 };

describe("the parts of Your move", () => {
	it("GIVEN two questions WHEN sorted THEN the one that waited longest is first, and both count", () => {
		const found = names([], [question("new", 1), question("old", 50)]);

		assert.deepEqual(found, { ...NOTHING, asked: ["old", "new"], needsYou: 2 });
	});

	it("GIVEN threads that failed, work and rest WHEN sorted THEN each is in one part, and a failure counts", () => {
		const found = names([
			thread("broke", "failed", 5),
			thread("busy", "working", 10),
			thread("rested", "resting", 20),
			thread("rested last", "resting", 2),
		]);

		assert.deepEqual(found, {
			...NOTHING,
			failed: ["broke"],
			working: ["busy"],
			finished: ["rested last", "rested"],
			needsYou: 1,
		});
	});

	it("GIVEN a thread at one job for 90 minutes WHEN sorted THEN it counts as the reader's, and one a minute short doesn't", () => {
		const limit = LONG_MS / 60_000;

		const found = names([thread("stuck?", "working", limit), thread("busy", "working", limit - 1)]);

		assert.deepEqual(found, { ...NOTHING, long: ["stuck?"], working: ["busy"], needsYou: 1 });
	});

	it("GIVEN threads at one job for hours WHEN sorted THEN only one without a step for half an hour counts as stuck", () => {
		const step = (minutesAgo: number) => ({ doing: "running", at: epochOf(NOW - minutesAgo * 60_000) }) as const;

		const found = names([
			thread("quiet", "working", 300, { step: step(QUIET_MS / 60_000) }),
			thread("long", "working", 300, { step: step(QUIET_MS / 60_000 - 1) }),
		]);

		assert.deepEqual(found, { ...NOTHING, long: ["quiet"], working: ["long"], needsYou: 1 });
	});

	it("GIVEN a thread that may have hung WHEN its coordinator hears of it THEN it stands with those at work, and doesn't count", () => {
		const found = names([thread("stuck?", "working", 300, { isWatched: true })]);

		assert.deepEqual(found, { ...NOTHING, working: ["stuck?"] });
	});

	it("GIVEN a thread that asks WHEN sorted THEN it stands under its question alone, whether it rests, works or was settled", () => {
		const threads = [
			thread("rests", "resting", 3),
			thread("works", "working", 3),
			thread("settled", "resting", 3, { settled: true }),
		];

		const found = names(threads, [question("rests", 3), question("works", 2), question("settled", 1)]);

		assert.deepEqual(found, { ...NOTHING, asked: ["rests", "works", "settled"], needsYou: 3 });
	});

	it("GIVEN a thread that asked and then failed WHEN sorted THEN both are the reader's", () => {
		const found = names([thread("broke", "failed", 2)], [question("broke", 3)]);

		assert.deepEqual(found, { ...NOTHING, asked: ["broke"], failed: ["broke"], needsYou: 2 });
	});

	it("GIVEN a thread last written to hours ago but at this job for a minute WHEN sorted THEN it isn't long", () => {
		const found = names([thread("answered late", "working", 300, { since: epochOf(NOW - 60_000) })]);

		assert.deepEqual(found, { ...NOTHING, working: ["answered late"] });
	});

	it("GIVEN settled threads WHEN sorted THEN they are in no part, also one that failed", () => {
		const found = names([
			thread("done", "resting", 3, { settled: true }),
			thread("gave up", "failed", 3, { settled: true }),
		]);

		assert.deepEqual(found, NOTHING);
	});
});
