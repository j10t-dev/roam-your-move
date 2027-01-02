// When a chat is woken because too few work beside it, and for what: the rule alone, and in a real Roam at later times.

import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { after, before, describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context, epochOf, type SessionId } from "@earendil-works/pi-roam/v1";
import { SessionControl } from "@earendil-works/pi-roam/v1/sessions";
import {
	callAnswer,
	owner,
	TEST_MODEL_PROVIDER,
	type TestServer,
	testServer,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import { isUsedUp } from "../claude-hours.ts";
import type { SnoozeOf, WorkNow } from "../contract.ts";
import { fewAtWorkLook, fewText, isToWake } from "../few-at-work.ts";
import { type ChatState, chatStates } from "../work-now.ts";
import {
	addYourMove,
	pluginFolders,
	say,
	snoozeFor,
	startWork,
	type WorkPlan,
	type Workshop,
	type World,
	withWork,
	workshop,
} from "./world.ts";

const MINUTE = 60_000;

describe("too few at work", () => {
	for (const { what, since, wokenAt, wakes } of [
		{ what: "for 9 minutes", since: 91, wokenAt: 0, wakes: false },
		{ what: "for 10 minutes", since: 90, wokenAt: 0, wakes: true },
		{ what: "for 24 minutes, and the chat was woken 14 minutes ago", since: 76, wokenAt: 86, wakes: false },
		{ what: "for 25 minutes, and the chat was woken 15 minutes ago", since: 75, wokenAt: 85, wakes: true },
	])
		it(`GIVEN too few at work ${what} WHEN it is looked at THEN the chat is ${wakes ? "" : "not "}woken`, () => {
			assert.equal(isToWake({ since: since * MINUTE, wokenAt: wokenAt * MINUTE }, 100 * MINUTE), wakes);
		});
});

describe("what the chat is told", () => {
	const work = (id: string, now: WorkNow["now"], { chats = [], waitsFor }: Made = {}): WorkNow => ({
		id,
		title: id.toUpperCase(),
		note: "",
		standing:
			waitsFor === undefined ? { kind: now === "in use" ? "in-use" : "open" } : { kind: "waiting", for: waitsFor },
		chats: chats as SessionId[],
		questions: [],
		now,
	});
	type Made = { readonly chats?: readonly string[]; readonly waitsFor?: string };

	it("GIVEN work nobody is on and two pieces that share a thread WHEN told THEN the first is named with its id, the two as sharing, and nothing else", () => {
		const text = fewText({
			atWork: 1,
			atLeast: 6,
			work: [
				work("rows", "being worked on", { chats: ["one"] }),
				work("rounds", "being worked on", { chats: ["one", "two"] }),
				work("speed", "being worked on", { chats: ["three"] }),
				work("shelf", "nobody is on it", { chats: ["one"] }),
				work("voice", "in use"),
				work("lid", "your turn"),
			],
		});

		assert.deepEqual(text.split("\n").slice(0, -1), [
			"1 thread is at work, and you want at least 6. Open in Your move, with nobody on it:",
			"- SHELF (shelf)",
			"Sharing a thread with other work, so that one of them lies still: ROWS, ROUNDS.",
		]);
	});

	it("GIVEN nothing nobody is on WHEN told THEN it says so, where new work comes from, and what each that waits waits for", () => {
		const text = fewText({
			atWork: 0,
			atLeast: 8,
			work: [
				work("voice", "in use"),
				work("microphones", "waiting", { waitsFor: "a microphone" }),
				work("room", "waiting", { waitsFor: "voice" }),
				{ ...work("lid", "waiting", { waitsFor: "the print" }), snoozedUntil: epochOf(1) },
			],
		});

		assert.deepEqual(text.split("\n").slice(0, -1), [
			"0 threads are at work, and you want at least 8. Nothing in Your move is open with nobody on it, so find the next work:",
			"- What the threads' reports left over or couldn't check.",
			"- The table of leftovers, where there is one.",
			"- What waits for something that may be there by now: MICROPHONES (microphones), for a microphone; ROOM (room), for VOICE.",
		]);
	});
});

describe("Claude's five hours", () => {
	const now = Date.parse("2027-01-02T05:00:00Z");
	const file = (utilization: number, resets_at: string | null) =>
		JSON.stringify({ readAt: 1, answer: { five_hour: { utilization, resets_at } } });
	for (const { what, text, usedUp } of [
		{ what: "used to 94%", text: file(94, "2027-01-02T07:40:00Z"), usedUp: false },
		{ what: "used to 95%", text: file(95, "2027-01-02T07:40:00Z"), usedUp: true },
		{ what: "used up, and begun anew since", text: file(100, "2027-01-02T04:59:00Z"), usedUp: false },
		{ what: "not begun", text: file(0, null), usedUp: false },
		{ what: "that nobody has read", text: "", usedUp: false },
		{ what: "in another shape", text: '{"answer":{}}', usedUp: false },
	])
		it(`GIVEN five hours ${what} WHEN read THEN they are ${usedUp ? "" : "not "}used up`, () => {
			assert.equal(isUsedUp(text, now), usedUp);
		});
});

describe("a coordinator that wants chats at work", () => {
	let folders: string[];
	let server: TestServer;
	let world: World;

	before(async () => {
		folders = await pluginFolders();
		server = await testServer({ plugins: [...folders, TEST_MODEL_PROVIDER] }, context);
		world = { server, owner: await owner(server, context) };
	});
	after(async () => {
		await server?.close(context);
		await Promise.all((folders ?? []).map((folder) => rm(folder, { recursive: true, force: true })));
	});

	const wants = (atLeast: number) =>
		callAnswer("codemode", {
			code: `await tools.j10t__your_move__list__want_at_work({ threads: ${atLeast} }); return 'Said so.';`,
		});
	/** How often `session` was woken by this, once it is at rest. */
	const wokenOf = async (session: SessionId): Promise<number> => {
		for (const end = Date.now() + 30_000; Date.now() < end; ) {
			const { state, answers } = await server.host.root(
				async (ctx) => (await ctx.get(SessionControl, { session })).answer({ entries: 50 }, ctx),
				context,
			);
			if (state === "idle") return answers.filter(({ author }) => author?.name === "Few at work").length;
			await new Promise((done) => setTimeout(done, 50));
		}
		throw new Error("waited 30 seconds for the coordinator at rest");
	};

	/** Looks at a minute from now on, and answers how often `coordinator` was woken by then. */
	const looksOf = (coordinator: SessionId) => {
		const start = Date.now();
		const look = fewAtWorkLook(server.host);
		return async (minute: number): Promise<number> => {
			await look(start + minute * MINUTE);
			return wokenOf(coordinator);
		};
	};
	/** Waits until the workspace's list says that `done` is at work, or no more. */
	const isSeen = ({ place, done }: Workshop, state: ChatState): Promise<void> =>
		server.host.root(
			async (ctx) => {
				while ((await chatStates(place, ctx)).get(done) !== state)
					await new Promise((next) => setTimeout(next, 50));
			},
			within(`the thread ${state}`, context),
		);
	/** Has the thread `done` be at work until it is stopped. */
	const begin = async (at: Workshop): Promise<void> => {
		await startWork(world, at.done, "Choose one");
		await isSeen(at, "working");
	};
	const stop = async (at: Workshop): Promise<void> => {
		await server.host.root(
			async (ctx) => (await ctx.get(SessionControl, { session: at.done })).stop({}, ctx),
			context,
		);
		await isSeen(at, "resting");
	};

	it("GIVEN open work nobody is on and no chat at work WHEN ten minutes went by THEN the coordinator is woken, again after 15 more, and no more once a chat works or it takes its wish back", async () => {
		const at = await workshop(
			world,
			[wants(1), "I want one.", "First.", "Second.", wants(0), "I want none."],
			[callAnswer("bash", { command: "sleep 600" }), "Done."],
		);
		const list = await addYourMove(world, at.place);
		await withWork(world, { place: at.place, list }, async (plan, ctx) => {
			await plan.change({ id: "shelf", title: "The shelf" }, ctx);
		});
		await say(world, at.coordinator, "Keep one at work", "I want one.");
		const lookAt = looksOf(at.coordinator);

		assert.deepEqual([await lookAt(0), await lookAt(9), await lookAt(10), await lookAt(24)], [0, 0, 1, 1]);
		assert.equal(await lookAt(25), 2);

		await begin(at);
		assert.deepEqual([await lookAt(50), await lookAt(70)], [2, 2]);
		await stop(at);

		await say(world, at.coordinator, "No more", "I want none.");
		assert.deepEqual([await lookAt(100), await lookAt(120)], [2, 2]);
	});

	it("GIVEN no open work but what waits or is put off WHEN ten minutes went by THEN the coordinator is woken once, and again only after the list or the number at work changed", async () => {
		const sleeps = callAnswer("bash", { command: "sleep 600" });
		const at = await workshop(
			world,
			[wants(6), "I want six.", "First.", "Second.", "Third.", "Fourth."],
			[sleeps, sleeps],
		);
		const list = await addYourMove(world, at.place);
		const change = (work: Parameters<WorkPlan["change"]>[0]) =>
			withWork(world, { place: at.place, list }, (plan, ctx) => plan.change(work, ctx));
		await change({ id: "shelf", title: "The shelf", waitsFor: "its release" });
		await change({ id: "sign", title: "The sign", standing: "parked" });
		await say(world, at.coordinator, "Keep six at work", "I want six.");
		const lookAt = looksOf(at.coordinator);

		assert.deepEqual([await lookAt(0), await lookAt(9), await lookAt(10)], [0, 0, 1]);
		await change({ id: "shelf", note: "Said otherwise" });
		assert.deepEqual([await lookAt(25), await lookAt(60)], [1, 1]);

		await change({ id: "shelf", standing: "in-use" });
		assert.deepEqual([await lookAt(61), await lookAt(90)], [2, 2]);

		await begin(at);
		assert.equal(await lookAt(91), 3);
		await stop(at);
		// Seen at rest before the quarter of an hour is over, and as many at work as when it was told after it.
		assert.equal(await lookAt(92), 3);
		await begin(at);
		assert.deepEqual([await lookAt(106), await lookAt(130)], [4, 4]);
	});

	it("GIVEN a coordinator that was told that no open work is left WHEN it takes its wish back and has it again THEN it is told once more after ten minutes", async () => {
		const at = await workshop(world, [
			...[wants(6), "I want six.", "First."],
			...[wants(0), "I want none."],
			...[wants(6), "Six again.", "Second."],
		]);
		await addYourMove(world, at.place);
		await say(world, at.coordinator, "Keep six at work", "I want six.");
		const lookAt = looksOf(at.coordinator);
		assert.deepEqual([await lookAt(0), await lookAt(10)], [0, 1]);

		await say(world, at.coordinator, "No more", "I want none.");
		assert.equal(await lookAt(30), 1);
		await say(world, at.coordinator, "Six after all", "Six again.");

		assert.deepEqual([await lookAt(31), await lookAt(40), await lookAt(41)], [1, 1, 2]);
	});

	it("GIVEN work that waits and that the person put off WHEN they wake it THEN the coordinator is told once more, as it may be there by now", async () => {
		const at = await workshop(world, [wants(6), "I want six.", "First.", "Second."]);
		const list = await addYourMove(world, at.place);
		const shelf: SnoozeOf = { kind: "work", id: "shelf" };
		await withWork(world, { place: at.place, list }, (plan, ctx) =>
			plan.change({ id: "shelf", title: "The shelf", waitsFor: "its release" }, ctx),
		);
		await snoozeFor(world, { place: at.place, list }, shelf, 3);
		await say(world, at.coordinator, "Keep six at work", "I want six.");
		const lookAt = looksOf(at.coordinator);
		assert.deepEqual([await lookAt(0), await lookAt(10), await lookAt(30)], [0, 1, 1]);

		await withWork(world, { place: at.place, list }, (plan, ctx) => plan.wake({ of: shelf }, ctx));

		assert.equal(await lookAt(31), 2);
	});
});
