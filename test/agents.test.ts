// What an agent is told, in a real worker: how to ask, and only where Your move was added. Both cases share one chat.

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
import { fauxAssistantMessage, fauxText, fauxToolCall } from "@earendil-works/pi-roam/v1/worker";
import { YourMoveKind } from "../contract.ts";
import { pluginFolders } from "./world.ts";

let folders: string[];
let server: TestServer;
let harness: TestHarness;

let added: Promise<void> | undefined;
/** Has Your move stand above the chat, from the first call on. */
function addAbove(): Promise<void> {
	added ??= addOnce();
	return added;
}
async function addOnce(): Promise<void> {
	const by = { kind: "person", person: (await owner(server, context)).person } as const;
	const { thing } = await server.host.root(async (ctx) => {
		const things = await ctx.get(Things, {});
		const made = { workspace: await things.pi({}, ctx), name: "Your move", input: {}, by };
		return makeThing(things, YourMoveKind, made, ctx);
	}, context);
	await harness.held(thing, ({ granted }) => granted !== undefined, context);
}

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

// First: it needs the chat as it is before.
it("GIVEN a chat WHEN Your move is added above it THEN its agent is told how to ask, and wasn't before", async () => {
	const told = async () => {
		harness.respond([fauxAssistantMessage([fauxText("Done.")])]);
		await harness.ask("Hello", context);
		return harness.sections().get("your-move");
	};
	assert.equal(await told(), undefined);

	await addAbove();

	assert.match((await told()) ?? "", /ask with pi__things__workspace__ask/);
});

it("GIVEN Your move in its workspace WHEN an agent adds work, asks about it and looks THEN the work is the person's turn", async () => {
	const code = [
		"const me = (await tools.pi__things__workspace__workspaces({})).at(-1).workspace;",
		"await tools.j10t__your_move__list__change({ id: 'shelf', title: 'The shelf', standing: 'in-use', chats: [me] });",
		"await tools.pi__things__workspace__ask({ question: 'Try it: turn the shelf.', choices: [\"It's good\", \"Something's not right\"] });",
		"return (await tools.j10t__your_move__list__look({})).map(({ id, title, now }) => [id, title, now]);",
	].join("\n");
	await addAbove();
	harness.respond([
		fauxAssistantMessage([fauxToolCall("codemode", { code })], { stopReason: "toolUse" }),
		fauxAssistantMessage([fauxText("Done.")]),
	]);

	await harness.ask("Make a shelf", context);

	const [answered] = harness.results();
	assert.match(JSON.stringify(answered), /shelf.{1,12}The shelf.{1,12}your turn/);
});
