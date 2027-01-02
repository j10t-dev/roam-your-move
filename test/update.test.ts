// Lists made by earlier versions, once the plugin is updated under a running Roam.

import assert from "node:assert/strict";
import { cp, rm } from "node:fs/promises";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context, type KindName, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { Things } from "@earendil-works/pi-roam/v1/server";
import {
	callAnswer,
	DESKTOP,
	type OpenedPage,
	openPage,
	owner,
	TEST_MODEL_PROVIDER,
} from "@earendil-works/pi-roam/v1/testing";
import type { YourMoveId } from "../contract.ts";
import { fetched, pluginFolders, say, type World, withWork, workshop } from "./world.ts";

const REPOSITORY = "https://github.com/j10t-dev/roam-your-move";
/** The last version whose lists held nothing. */
const VERSION_0_1 = { repository: REPOSITORY, commit: "1149d0b3fac800b646ac8776496a4c119409e381" };
/** A version that let a list be added to a single chat. */
const VERSION_0_2_0 = { repository: REPOSITORY, commit: "30f7464ae3256896ed60585b02c68faa2d64d209" };
/** The last version with a list for each workspace alone. */
const VERSION_0_13_2 = { repository: REPOSITORY, commit: "82db14614bbc2842885b15eab5346b5aadc22711" };

it("GIVEN a list with work in an order, some of it in use and one with a long note WHEN the plugin is updated from one list a workspace THEN all of it is in the one list, as it was", async () => {
	await updatedFrom(VERSION_0_13_2, async ({ world, page, update }) => {
		const code = [
			"const { j10t__your_move__list__change: change } = tools;",
			"await change({ id: 'sign', title: 'Sign' });",
			"await change({ id: 'shelf', title: 'Shelf', note: 'A line of many more words than stand under a name now', before: 'sign' });",
			"await change({ id: 'lid', title: 'Lid', standing: 'in-use' });",
			"return 'Added.';",
		].join("\n");
		const at = await workshop(world, [callAnswer("codemode", { code }), "All is on the list."]);
		const list = await addByName(world, at.place);
		await say(world, at.coordinator, "Add them", "All is on the list.");

		await update();

		await withWork(world, { place: at.place, list }, async (plan, ctx) => {
			assert.deepEqual(
				(await plan.look({}, ctx)).map(({ id, note, standing }) => [id, note.length > 0, standing.kind]),
				[
					["shelf", true, "open"],
					["sign", false, "open"],
					["lid", false, "in-use"],
				],
			);
		});
		await page.open(`/at/w/${at.coordinator}?app=pi.coding.app`);
		await page.browser.click("[data-your-move-top]");
		await page.browser.wait(
			`[...document.querySelectorAll("[data-your-move-work]")].map((row) => row.dataset.yourMoveWork).join() === "shelf,sign,lid"`,
		);
	});
});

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

it("GIVEN a second list in the coordinator's own chat WHEN its agent adds work THEN it is on the workspace's list, and the person sees that one wherever they open it", async () => {
	await updatedFrom(VERSION_0_2_0, async ({ world, page, update }) => {
		const code = "await tools.j10t__your_move__list__change({ id: 'shelf', title: 'The shelf' }); return 'Added.';";
		const at = await workshop(world, [callAnswer("codemode", { code }), "It is on the list."]);
		const list = await addByName(world, at.place);
		const stray = await addByName(world, at.coordinator);

		await update();
		await say(world, at.coordinator, "Add the shelf", "It is on the list.");

		await withWork(world, { place: at.place, list }, async (plan, ctx) => {
			assert.deepEqual(
				(await plan.look({}, ctx)).map(({ title }) => title),
				["The shelf"],
			);
		});
		await page.open(`/at/w/${at.coordinator}/t/${stray}`);
		await page.browser.wait(`document.body.innerText.includes("The shelf")`);
	});
});

/** Runs `check` on a Roam with the plugin as it was at `version`; `update` puts the present one in its place. */
async function updatedFrom(
	version: typeof VERSION_0_1,
	check: (roam: {
		readonly world: World;
		readonly page: OpenedPage;
		readonly update: () => Promise<unknown>;
	}) => Promise<void>,
): Promise<void> {
	const [now, ...others] = await pluginFolders();
	const old = await fetched(version);
	const page = await openPage(
		{ plugins: [old, ...others, TEST_MODEL_PROVIDER], as: owner, viewport: DESKTOP },
		context,
	);
	const { server } = page;
	try {
		await check({
			world: { server, owner: page.as },
			page,
			update: async () => {
				await cp(now!, old, { recursive: true, force: true });
				await server.apply(context);
			},
		});
	} finally {
		await page.close(context);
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
