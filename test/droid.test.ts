// What other plugins draw of ours by name, on a real page, from such a plugin: the droids, and "Later" on a question.
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { after, before, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, type SessionId } from "@earendil-works/pi-roam/v1";
import { DESKTOP, type OpenedPage, openPage, owner, TEST_MODEL_PROVIDER } from "@earendil-works/pi-roam/v1/testing";
import { bodyUrl, workspaceLooks } from "../creature.ts";
import { addYourMove, asking, pluginFolders, questionOf, say, type Workshop, type World, workshop } from "./world.ts";

const HOST = fileURLToPath(new URL("./droid-host", import.meta.url));

let folders: string[];
let page: OpenedPage;
let at: Workshop;
let world: World;

before(async () => {
	folders = await pluginFolders();
	page = await openPage({ plugins: [...folders, HOST, TEST_MODEL_PROVIDER], as: owner, viewport: DESKTOP }, context);
	world = { server: page.server, owner: page.as };
	at = await workshop(world, [], [asking("Which lid?"), "I asked."]);
	await addYourMove(world, at.place);
});
after(async () => {
	await page?.close(context);
	await Promise.all((folders ?? []).map((folder) => rm(folder, { recursive: true, force: true })));
});

it("GIVEN a workspace's main chat and a thread WHEN another plugin draws their droids THEN both have the workspace's own, and only the main chat has that of a main chat", async () => {
	const { browser } = page;
	const drawn = (session: SessionId, which: "any" | "main") =>
		`(document.querySelector('[data-droids="${session}"] [data-${which}] img')?.src ?? null)`;
	await page.open(`/at/w/${at.open}?from=pi.coding.app`);
	await browser.wait(
		[drawn(at.coordinator, "any"), drawn(at.coordinator, "main"), drawn(at.open, "any")]
			.map((picture) => `${picture} !== null`)
			.join(" && "),
	);

	const own = bodyUrl(workspaceLooks(at.place, "Workshop"), "awake");
	for (const picture of [drawn(at.coordinator, "any"), drawn(at.coordinator, "main"), drawn(at.open, "any")])
		assert.equal(await browser.evaluate(picture), own);
	// Who is the main chat is known by now: that one has its picture.
	assert.equal(await browser.evaluate(drawn(at.open, "main")), null);
});

it('GIVEN a question on another plugin\'s card WHEN the person picks a time under "Later" THEN it says until when, calls nobody, and can be woken there', async () => {
	const { browser } = page;
	await say(world, at.done, "Do it", "I asked.");
	const request = await questionOf(world, at.done);
	await page.open(`/at/w/${at.open}?app=pi.coding.app&later=${at.done},${request}`);
	const later = `document.querySelector("[data-your-move-later]")`;
	const calls = (count: number) =>
		`document.querySelector("[data-your-move-chip]")?.dataset.yourMoveChip === "${count}"`;
	await browser.wait(calls(1));
	await browser.wait(`${later}?.textContent === "Later"`);

	await browser.evaluate(`${later}.querySelector("button").click()`);
	await browser.wait(`document.querySelector("[data-your-move-snooze-time=tomorrow]") !== null`);
	await browser.evaluate(`document.querySelector("[data-your-move-snooze-time=tomorrow]").click()`);

	await browser.wait(`${later}?.textContent === "Snoozed until tomorrow 09:00Wake now"`);
	await browser.wait(calls(0));
	await browser.evaluate(`${later}.querySelector("[data-your-move-wake]").click()`);
	await browser.wait(`${later}?.textContent === "Later"`);
	await browser.wait(calls(1));
});
