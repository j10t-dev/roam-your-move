// What an agent is told, in a real worker: how to ask, and only where Your move was added.

import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { after, before, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { makeThing, Things } from "@earendil-works/pi-roam/v1/server";
import {
	owner,
	TEST_MODEL_PROVIDER,
	type TestHarness,
	type TestServer,
	testHarness,
	testServer,
} from "@earendil-works/pi-roam/v1/testing";
import { fauxAssistantMessage, fauxText } from "@earendil-works/pi-roam/v1/worker";
import { YourMoveKind } from "../contract.ts";
import { pluginFolders } from "./world.ts";

let folders: string[];
let server: TestServer;
let harness: TestHarness;

before(async () => {
	folders = await pluginFolders();
	server = await testServer({ plugins: [...folders, TEST_MODEL_PROVIDER] }, context);
	harness = await testHarness(server, { plugins: [folders[0]!], settings: "agent thing" }, context);
});
after(async () => {
	await harness?.close(context);
	await server?.close(context);
	await Promise.all((folders ?? []).map((folder) => rm(folder, { recursive: true, force: true })));
});

it("GIVEN a chat WHEN Your move is added above it THEN its agent is told how to ask, and wasn't before", async () => {
	const told = async () => {
		harness.respond([fauxAssistantMessage([fauxText("Done.")])]);
		await harness.ask("Hello", context);
		return harness.sections().get("your-move");
	};
	assert.equal(await told(), undefined);

	const by = { kind: "person", person: (await owner(server, context)).person } as const;
	const { thing } = await server.host.root(async (ctx) => {
		const things = await ctx.get(Things, {});
		return makeThing(
			things,
			YourMoveKind,
			{ workspace: await things.pi({}, ctx), name: "Your move", input: {}, by },
			ctx,
		);
	}, context);
	await harness.held(thing, ({ granted }) => granted !== undefined, context);

	assert.match((await told()) ?? "", /ask with pi__things__workspace__ask/);
});
