// That what an agent said of its work outlives an update and a restart, and not the job it belongs to: real chats in real
// processes, as what is proved is what they send and what the server keeps.

import assert from "node:assert/strict";
import { appendFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context, epochOf, type SessionId, until } from "@earendil-works/pi-roam/v1";
import { SessionControl } from "@earendil-works/pi-roam/v1/sessions";
import { callAnswer, owner, TEST_MODEL_PROVIDER, testServer, within } from "@earendil-works/pi-roam/v1/testing";
import type { Step } from "../contract.ts";
import { withLines } from "../doings.ts";
import { chatStates } from "../work-now.ts";
import { addYourMove, modelAnswering, pluginFolders, startWork, type World, withWork, workshop } from "./world.ts";

const AT = [1, 2, 3].map((minute) => epochOf(minute * 60_000)) as [Step["at"], Step["at"], Step["at"]];

describe("a chat's last step and its line", () => {
	for (const { what, doing, line, step } of [
		{ what: "only a step", doing: { doing: "reading", at: AT[1] }, step: { doing: "reading", at: AT[1] } },
		{
			what: "a line and a step after it",
			doing: { doing: "reading", at: AT[1] },
			line: { line: "3 of 4", at: AT[0] },
			step: { doing: "reading", at: AT[1], note: { line: "3 of 4", at: AT[0] } },
		},
		{
			what: "a line after its last step",
			doing: { doing: "reading", at: AT[1] },
			line: { line: "3 of 4", at: AT[2] },
			step: { doing: "reading", at: AT[2], note: { line: "3 of 4", at: AT[2] } },
		},
		{
			what: "only a line, as after a restart",
			line: { line: "3 of 4", at: AT[0] },
			step: { doing: "running", at: AT[0], note: { line: "3 of 4", at: AT[0] } },
		},
	] as const)
		it(`GIVEN ${what} WHEN read THEN it is one step with the later time`, () => {
			assert.deepEqual(withLines(doing ? { chat: doing } : {}, line ? { chat: line } : {}), { chat: step });
		});
});

/** A chat counts as at rest after two seconds. */
const LONGER_THAN_A_REST_MS = 4_000;

describe("a line of a chat at work", () => {
	const LINE = "3 of 4: testing at phone size";
	const says = callAnswer("codemode", {
		code: `await tools.badlogic__coordinator__coordinator__note({ line: ${JSON.stringify(LINE)} }); return "Noted.";`,
	});
	/** A call cut short, at which the model's request fails. */
	const UNREADABLE = callAnswer("bash", {}).slice(0, -1);
	const sleeps = (seconds: number) => callAnswer("bash", { command: `sleep ${seconds}` });
	let folders: string[];
	let world: World;

	before(async () => {
		folders = await pluginFolders();
		const server = await testServer({ plugins: [...folders, TEST_MODEL_PROVIDER] }, context);
		world = { server, owner: await owner(server, context) };
	});
	after(async () => {
		await world?.server.close(context);
		await Promise.all((folders ?? []).map((folder) => rm(folder, { recursive: true, force: true })));
	});

	/** A thread whose model answers `answers`, at work, what reads its note in the list once that `isSo`, and how it stands once its run is over. */
	const begun = async (answers: readonly string[]) => {
		const { place, done: session } = await workshop(world, [], answers);
		const list = await addYourMove(world, place);
		await startWork(world, session, "Do it");
		const noteOnce = (what: string, isSo: (note: Step["note"]) => boolean): Promise<Step["note"]> =>
			withWork(world, { place, list }, async (plan, ctx) => {
				const doings = await until(plan.doings, (now) => isSo(now[session]?.note), within(what, ctx));
				return doings[session]?.note;
			});
		const stateOnceOver = () =>
			world.server.host.root(
				async (ctx) => {
					for (;;) {
						const state = (await chatStates(place, ctx)).get(session);
						if (state !== "working") return state;
						await new Promise((next) => setTimeout(next, 50));
					}
				},
				within("the run over", context),
			);
		return { session, noteOnce, stateOnceOver };
	};
	const answered = (session: SessionId, text: string): Promise<void> =>
		world.server.host.root(
			async (ctx) => {
				const control = await ctx.get(SessionControl, { session });
				while (!(await control.answer({ entries: 50 }, ctx)).answers.some((answer) => answer.text === text))
					await new Promise((next) => setTimeout(next, 50));
			},
			within(`"${text}"`, context),
		);
	const isSaid = (note: Step["note"]) => note?.line === LINE;

	for (const { how, last, stops, state } of [
		{ how: "ends with an answer", last: [sleeps(2), "All done."], stops: false, state: "resting" },
		{ how: "fails", last: [sleeps(2), UNREADABLE], stops: false, state: "failed" },
		{ how: "is stopped", last: [sleeps(600)], stops: true, state: "resting" },
	])
		it(`GIVEN a run that said a line WHEN it ${how} THEN the line is gone`, async () => {
			const { session, noteOnce, stateOnceOver } = await begun([says, ...last]);
			await noteOnce("the line", isSaid);
			if (stops)
				await world.server.host.root(
					async (ctx) => (await ctx.get(SessionControl, { session })).stop({}, ctx),
					context,
				);
			await noteOnce("no line", (note) => note === undefined);
			assert.equal(await stateOnceOver(), state);
		});

	it("GIVEN a chat whose agent said a line and handed its work to a helper WHEN its own turn ends THEN the line stays while the helper works, and goes once the chat rests", async () => {
		const helper = { name: "Helper", task: "Do it", model: await modelAnswering(world, [sleeps(8), "Helped."]) };
		const handsOn = callAnswer("codemode", {
			code: `await tools.pi__subagents__tools__spawn(${JSON.stringify(helper)}); return "Handed on.";`,
		});
		const { session, noteOnce } = await begun([says, handsOn, "My helper is at it.", "All done."]);
		await answered(session, "My helper is at it.");
		await new Promise((done) => setTimeout(done, LONGER_THAN_A_REST_MS));
		await noteOnce("the line while the helper works", isSaid);

		await answered(session, "All done.");
		await noteOnce("no line", (note) => note === undefined);
	});

	it("GIVEN a run that goes on WHEN the plugin is updated, and then Roam restarts THEN its line is there with its time both times", async () => {
		const { noteOnce } = await begun([says, sleeps(600), sleeps(600)]);
		const said = await noteOnce("the line", isSaid);

		await appendFile(join(folders[0]!, "doings.ts"), "\n// Another version.\n");
		await world.server.apply(context);
		assert.deepEqual(await noteOnce("the line after the update", isSaid), said);

		world = { ...world, server: await world.server.restart(context) };
		await new Promise((done) => setTimeout(done, LONGER_THAN_A_REST_MS));
		assert.deepEqual(await noteOnce("the line after the restart", isSaid), said);
	});
});
