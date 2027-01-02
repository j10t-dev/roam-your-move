// That each answer reaches the work it is about, also where the work is changed in the moment the answer is taken in:
// a real Roam, as what is proved is the order in which its writes come.

import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { after, before, describe, it } from "node:test";
import {
	BACKGROUND_CONTEXT as context,
	epochNow,
	epochOf,
	Question,
	Request,
	type RequestId,
	until,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { RequestOutcomeOf, raiseAsServer, Things } from "@earendil-works/pi-roam/v1/server";
import { ids, owner, testServer, within } from "@earendil-works/pi-roam/v1/testing";
import { type Work, YourMoveKind } from "../contract.ts";
import { addYourMove, asOwner, plainWorkspace, pluginFolders, type World, withWork } from "./world.ts";

describe("an answer about work", () => {
	let folders: string[];
	let world: World;

	before(async () => {
		folders = await pluginFolders();
		const server = await testServer({ plugins: folders }, context);
		world = { server, owner: await owner(server, context) };
	});
	after(async () => {
		await world?.server.close(context);
		await Promise.all((folders ?? []).map((folder) => rm(folder, { recursive: true, force: true })));
	});

	it("GIVEN an interruption after the verdict WHEN the words are not stored yet THEN the list still holds the question for replay", async () => {
		const place = await plainWorkspace(world, "Interrupted");
		const list = await addYourMove(world, place);
		const question = await ask(world, place, "Try it: turn the shelf.");
		await withWork(world, { place, list }, async (plan, ctx) => {
			await plan.change({ id: "shelf", title: "Shelf", standing: "in-use", question }, ctx);
			await world.server.host.root(async (root) => {
				const inside = withTicks(await root.get(YourMoveKind.contract, { workspace: place, thing: list }), "plan")!;
				const said = await inside.said!.watch(root);
				try {
					const atVerdict = until(inside.work!, (now) => now.some(isDone), within("a verdict", root)).then(
						([shelf]) => ({ words: said.value[0]?.words, pending: shelf?.questions }),
					);
					await answer(world, question, "It's good");
					const { words, pending } = await atVerdict;
					assert.ok(
						words === "It's good" || pending?.includes(question),
						"the answer must be recorded or recoverable",
					);
				} finally {
					await said.stop();
				}
			}, context);
			await until(plan.work!, isOver, within("the question cleared", ctx));
			const saved = await until(plan.said!, (now) => now.length > 0, within("words", ctx));
			assert.deepEqual(
				saved.map(({ words }) => words),
				["It's good"],
			);
		});
	});

	it("GIVEN a question moving as its answer arrives WHEN the verdict is taken in THEN its words and verdict go to the same work", async () => {
		const place = await plainWorkspace(world, "Moving");
		const list = await addYourMove(world, place);
		const question = await ask(world, place, "Try it: turn the shelf.");
		await withWork(world, { place, list }, async (plan, ctx) => {
			await plan.change({ id: "shelf", title: "Shelf", standing: "in-use", question }, ctx);
			await plan.change({ id: "lid", title: "Lid", standing: "in-use" }, ctx);
			await world.server.host.root(async (root) => {
				const inside = withTicks(await root.get(YourMoveKind.contract, { workspace: place, thing: list }), "plan")!;
				const asked = await root.get(RequestOutcomeOf, { request: question });
				const moving = until(asked.outcome, ({ kind }) => kind === "resolved", within("answered", root)).then(() =>
					inside.change({ id: "lid", question }, root),
				);
				await answer(world, question, "It's good");
				await moving;
			}, context);
			const work = await until(plan.work!, isOver, within("a verdict", ctx));
			const said = await until(plan.said!, (now) => now.length > 0, within("the person's words", ctx));
			assert.deepEqual(
				work.filter(isDone).map(({ id }) => id),
				["lid"],
			);
			assert.deepEqual(
				said.map(({ work, words }) => [work, words]),
				[["lid", "It's good"]],
			);
		});
	});

	it("GIVEN a question just answered WHEN the agent looks before the list has caught up THEN the answer counts and it lists no open question", async () => {
		const place = await plainWorkspace(world, "Reading");
		const list = await addYourMove(world, place);
		const question = await ask(world, place, "Try it: turn the shelf.");
		await withWork(world, { place, list }, async (plan, ctx) => {
			await plan.change({ id: "shelf", title: "Shelf", standing: "in-use", question }, ctx);
			assert.deepEqual((await plan.look({}, ctx))[0]?.questions, [question]);
			await world.server.host.root(async (root) => {
				const inside = withTicks(await root.get(YourMoveKind.contract, { workspace: place, thing: list }), "plan")!;
				const asked = await root.get(RequestOutcomeOf, { request: question });
				const looking = until(asked.outcome, ({ kind }) => kind === "resolved", within("answered", root)).then(() =>
					inside.look({}, root),
				);
				await answer(world, question, "It's good");
				const [read] = await looking;
				assert.deepEqual([read?.questions, read?.now, read?.standing.kind], [[], "done", "done"]);
			}, context);
		});
	});

	it(
		"GIVEN an answer just taken in for one piece of work WHEN its question is given to another in that moment THEN that one has the answer too, and the question is over",
		{ timeout: 30_000 },
		async () => {
			const place = await plainWorkspace(world, "Workshop");
			const list = await addYourMove(world, place);
			const question = await ask(world, place, "Try it: turn the shelf.");
			await withWork(world, { place, list }, async (plan, ctx) => {
				await plan.change({ id: "shelf", title: "Shelf", standing: "in-use", question }, ctx);
				await plan.change({ id: "lid", title: "Lid", standing: "in-use" }, ctx);
				await plan.putOff({ question, at: epochOf(epochNow() + 3_600_000), until: "the glue is dry" }, ctx);

				// From within the server: over a link the change would come too late to meet it.
				const given = world.server.host.root(async (root) => {
					const held = await root.get(YourMoveKind.contract, { workspace: place, thing: list });
					const inside = withTicks(held, "plan")!;
					await until(inside.work!, isOver, within("the answer taken in", root));
					await inside.change({ id: "lid", question }, root);
				}, context);
				await answer(world, question, "It's good");
				await given;

				// Still held, as by an open page: a list opened anew looks at all its questions again.
				const both = await until(plan.work!, (now) => now.every(isDone), within("the answer on both", ctx));
				assert.ok(isOver(both));
			});
		},
	);
});

const isOver = (work: readonly Work[]): boolean => work.every(({ questions }) => questions.length === 0);
const isDone = ({ standing }: Work): boolean => standing.kind === "done";

/** Asks the owner `question` at `place`, and answers its id. */
function ask(world: World, place: WorkspaceId, question: string): Promise<RequestId> {
	return world.server.host.root(async (ctx) => {
		const asked = {
			workspace: place,
			input: { question, choices: ["It's good", "Something's not right"] },
			why: "It is live.",
			by: { kind: "plugin" as const, plugin: ids.plugin("acme.licences") },
			to: [world.owner.person],
		};
		return (await raiseAsServer(await ctx.get(Things, {}), Question, asked, ctx)).request;
	}, context);
}

/** Answers `request` as the owner. */
function answer(world: World, request: RequestId, text: string): Promise<unknown> {
	return asOwner(world, async (ctx) =>
		withTicks(await ctx.get(Request, { request }), "respond")!.answer({ answer: { text } }, ctx),
	);
}
