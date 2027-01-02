// When a chat is woken because too few work beside it, and for what: the rule alone, and in a real Roam at later times.

import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { after, before, describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context, type SessionId } from "@earendil-works/pi-roam/v1";
import { SessionControl } from "@earendil-works/pi-roam/v1/sessions";
import {
	callAnswer,
	owner,
	TEST_MODEL_PROVIDER,
	type TestServer,
	testServer,
} from "@earendil-works/pi-roam/v1/testing";
import { isUsedUp } from "../claude-hours.ts";
import type { WorkNow } from "../contract.ts";
import { fewAtWorkLook, fewText, isToWake } from "../few-at-work.ts";
import { addYourMove, pluginFolders, say, startWork, type World, withWork, workshop } from "./world.ts";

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

it("GIVEN work nobody is on and two pieces that share a thread WHEN told THEN the first is named with its id, the two as sharing, and nothing else", () => {
	const work = (id: string, now: WorkNow["now"], ...chats: string[]): WorkNow => ({
		id,
		title: id.toUpperCase(),
		note: "",
		standing: { kind: now === "in use" ? "in-use" : "open" },
		chats: chats as SessionId[],
		questions: [],
		now,
	});
	const text = fewText({
		atWork: 1,
		atLeast: 6,
		work: [
			work("rows", "being worked on", "one"),
			work("rounds", "being worked on", "one", "two"),
			work("speed", "being worked on", "three"),
			work("shelf", "nobody is on it", "one"),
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
		const start = Date.now();
		const look = fewAtWorkLook(server.host);
		const lookAt = async (minute: number) => {
			await look(start + minute * MINUTE);
			return wokenOf(at.coordinator);
		};

		assert.deepEqual([await lookAt(0), await lookAt(9), await lookAt(10), await lookAt(24)], [0, 0, 1, 1]);
		assert.equal(await lookAt(25), 2);

		await startWork(world, at.done, "Choose one");
		await server.host.root(async (ctx) => {
			const control = await ctx.get(SessionControl, { session: at.done });
			while ((await control.answer({ entries: 1 }, ctx)).state !== "working")
				await new Promise((done) => setTimeout(done, 50));
		}, context);
		assert.deepEqual([await lookAt(50), await lookAt(70)], [2, 2]);
		await server.host.root(
			async (ctx) => (await ctx.get(SessionControl, { session: at.done })).stop({}, ctx),
			context,
		);

		await say(world, at.coordinator, "No more", "I want none.");
		assert.deepEqual([await lookAt(100), await lookAt(120)], [2, 2]);
	});

	it("GIVEN no open work but what waits or is put off WHEN ten minutes went by THEN nobody is woken", async () => {
		const at = await workshop(world, [wants(6), "I want six."]);
		const list = await addYourMove(world, at.place);
		await withWork(world, { place: at.place, list }, async (plan, ctx) => {
			await plan.change({ id: "shelf", title: "The shelf", waitsFor: "its release" }, ctx);
			await plan.change({ id: "sign", title: "The sign", standing: "parked" }, ctx);
		});
		await say(world, at.coordinator, "Keep six at work", "I want six.");
		const start = Date.now();
		const look = fewAtWorkLook(server.host);

		for (const minute of [0, 10, 20]) await look(start + minute * MINUTE);

		assert.equal(await wokenOf(at.coordinator), 0);
	});
});
