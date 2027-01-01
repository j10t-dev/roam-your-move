// Lists made by earlier versions, once the plugin is updated under a running Roam.

import assert from "node:assert/strict";
import { cp, rm } from "node:fs/promises";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context, type KindName, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { Things } from "@earendil-works/pi-roam/v1/server";
import { callAnswer, owner, TEST_MODEL_PROVIDER, testServer } from "@earendil-works/pi-roam/v1/testing";
import type { YourMoveId } from "../contract.ts";
import { fetched, pluginFolders, say, type World, withWork, workshop } from "./world.ts";

const REPOSITORY = "https://github.com/j10t-dev/roam-your-move";
/** The last version whose lists held nothing. */
const VERSION_0_1 = { repository: REPOSITORY, commit: "1149d0b3fac800b646ac8776496a4c119409e381" };
/** A version that let a list be added to a single chat. */
const VERSION_0_2_0 = { repository: REPOSITORY, commit: "30f7464ae3256896ed60585b02c68faa2d64d209" };

it("GIVEN a list made by version 0.1 WHEN the plugin is updated THEN the same list takes work", async () => {
	await updatedFrom(VERSION_0_1, async ({ world, update }) => {
		const at = await workshop(world, []);
		const list = await addByName(world, at.place);

		await update();

		await withWork(world, { place: at.place, list }, async (plan, ctx) => {
			await plan.change({ id: "shelf", title: "The shelf" }, ctx);
			assert.deepEqual(
				(await plan.look({}, ctx)).map(({ title, now }) => [title, now]),
				[["The shelf", "nobody is on it"]],
			);
		});
	});
});

it("GIVEN a second list in the coordinator's own chat WHEN its agent adds work THEN it is on the workspace's list, which the person sees", async () => {
	await updatedFrom(VERSION_0_2_0, async ({ world, update }) => {
		const code = "await tools.j10t__your_move__list__change({ id: 'shelf', title: 'The shelf' }); return 'Added.';";
		const at = await workshop(world, [callAnswer("codemode", { code }), "It is on the list."]);
		const list = await addByName(world, at.place);
		await addByName(world, at.coordinator);

		await update();
		await say(world, at.coordinator, "Add the shelf", "It is on the list.");

		await withWork(world, { place: at.place, list }, async (plan, ctx) => {
			assert.deepEqual(
				(await plan.look({}, ctx)).map(({ title }) => title),
				["The shelf"],
			);
		});
	});
});

/** Runs `check` on a Roam with the plugin as it was at `version`; `update` puts the present one in its place. */
async function updatedFrom(
	version: typeof VERSION_0_1,
	check: (roam: { readonly world: World; readonly update: () => Promise<unknown> }) => Promise<void>,
): Promise<void> {
	const [now, ...others] = await pluginFolders();
	const old = await fetched(version);
	const server = await testServer({ plugins: [old, ...others, TEST_MODEL_PROVIDER] }, context);
	try {
		const world = { server, owner: await owner(server, context) };
		await check({
			world,
			update: async () => {
				await cp(now!, old, { recursive: true, force: true });
				await server.apply(context);
			},
		});
	} finally {
		await server.close(context);
		await Promise.all([old, now!, ...others].map((folder) => rm(folder, { recursive: true, force: true })));
	}
}

/** Adds a list at `workspace` by its kind's name: the kind itself is the earlier version's. */
function addByName(world: World, workspace: WorkspaceId): Promise<YourMoveId> {
	const by = { kind: "person", person: world.owner.person } as const;
	return world.server.host.root(async (ctx) => {
		const kind = "j10t.your-move.list" as KindName;
		const made = { kind, workspace, name: "Your move", input: {}, by };
		return (await (await ctx.get(Things, {})).make(made, ctx)).thing as YourMoveId;
	}, context);
}
