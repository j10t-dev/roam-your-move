// A list that version 0.1 made, which held nothing, once the plugin is updated under a running Roam: it takes work.

import assert from "node:assert/strict";
import { cp, rm } from "node:fs/promises";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context, type KindName } from "@earendil-works/pi-roam/v1";
import { Things } from "@earendil-works/pi-roam/v1/server";
import { owner, testServer } from "@earendil-works/pi-roam/v1/testing";
import type { YourMoveId } from "../contract.ts";
import { fetched, ownFolder, pluginFolders, withWork } from "./world.ts";

const VERSION_0_1 = {
	repository: "https://github.com/j10t-dev/roam-your-move",
	commit: "1149d0b3fac800b646ac8776496a4c119409e381",
};

it("GIVEN a list made by version 0.1 WHEN the plugin is updated THEN the same list takes work", async () => {
	const [, ...others] = await pluginFolders();
	const old = await fetched(VERSION_0_1);
	const now = await ownFolder();
	const server = await testServer({ plugins: [old, ...others] }, context);
	try {
		const world = { server, owner: await owner(server, context) };
		const by = { kind: "person", person: world.owner.person } as const;
		const { place, list } = await server.host.root(async (ctx) => {
			const things = await ctx.get(Things, {});
			const pi = await things.pi({}, ctx);
			const kind = "j10t.your-move.list" as KindName;
			const { thing } = await things.make({ kind, workspace: pi, name: "Your move", input: {}, by }, ctx);
			return { place: pi, list: thing as YourMoveId };
		}, context);

		await cp(now, old, { recursive: true, force: true });
		await server.apply(context);

		await withWork(world, { place, list }, async (plan, ctx) => {
			await plan.change({ id: "shelf", title: "The shelf" }, ctx);
			assert.deepEqual(
				(await plan.look({}, ctx)).map(({ title, now }) => [title, now]),
				[["The shelf", "nobody is on it"]],
			);
		});
	} finally {
		await server.close(context);
		await Promise.all([old, now, ...others].map((folder) => rm(folder, { recursive: true, force: true })));
	}
});
