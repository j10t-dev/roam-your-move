// The creatures in Roam's own sidebar, as their owner meets them: a full page, since they stand on Roam's rows by rules
// alone. Run it after an update of Roam: should its rows change, this says so.

import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { after, afterEach, before, describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import {
	type Browser,
	callAnswer,
	DESKTOP,
	type OpenedPage,
	openPage,
	owner,
	PHONE,
	TEST_MODEL_PROVIDER,
} from "@earendil-works/pi-roam/v1/testing";
import { addYourMove, asking, pluginFolders, say, settleAll, startWork, type World, workshop } from "./world.ts";

let folders: string[];
let page: OpenedPage;
let browser: Browser;
let world: World;

before(async () => {
	folders = await pluginFolders();
	page = await openPage({ plugins: [...folders, TEST_MODEL_PROVIDER], as: owner, viewport: DESKTOP }, context);
	browser = page.browser;
	world = { server: page.server, owner: page.as };
	await browser.leave();
});
after(async () => {
	await page?.close(context);
	await Promise.all((folders ?? []).map((folder) => rm(folder, { recursive: true, force: true })));
});
afterEach(async () => {
	await browser.leave();
	await browser.size(DESKTOP);
	const errors = browser.errors.splice(0).filter((error) => !/warning: pi-roam: .* but never uses it/.test(error));
	assert.deepEqual(errors, []);
});

describe("a chat's row in the sidebar", () => {
	it("GIVEN a chat that asks WHEN the sidebar shows THEN its row has its creature, its question and a word, and still opens it", async () => {
		const at = await workshop(world, [], [asking("Ship it?"), "I asked."]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "I asked.");
		await openChat(at.coordinator);

		await shows(at.done, { word: "Needs you", line: "Ship it?" });
		assert.equal(await browser.evaluate(HAS_CREATURE(at.done)), true);
		assert.equal(await browser.evaluate(NAME_IS_SEEN(at.done)), true);

		await browser.click(`[data-coding-row="${at.done}"]`);

		await browser.wait(`location.pathname.includes("/${at.done}")`);
	});

	it("GIVEN a chat whose run failed WHEN the sidebar shows THEN it says why, in Roam's words", async () => {
		const at = await workshop(world, [], "fails");
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "no_model");
		await openChat(at.coordinator);

		await shows(at.done, { word: "Failed", line: "No model available" });
	});

	it("GIVEN a chat at work WHEN its agent reads THEN its row says so, and nothing calls", async () => {
		const at = await workshop(world, [], [READS_AND_GOES_ON]);
		await addYourMove(world, at.place);
		await openChat(at.coordinator);

		await startWork(world, at.done, "Do it");

		await shows(at.done, { word: "", line: "Reading" });
		await shows(at.coordinator, { word: "", line: "1 at work" });
	});

	it("GIVEN settled chats WHEN Settled is unfolded THEN they rest there, with nothing said", async () => {
		const at = await workshop(world, []);
		await addYourMove(world, at.place);
		await settleAll(world, [at.done]);
		await openChat(at.coordinator);
		// The rows above have come to rest, so that the press finds the line where it was seen.
		await browser.wait(HAS_CREATURE(at.coordinator));
		await browser.wait(`document.querySelector("[data-settled-fold]")?.textContent.includes("1")`);

		await browser.click("[data-settled-fold]");

		await browser.wait(`document.querySelector('[data-settled] [data-coding-row="${at.done}"]') !== null`);
		await browser.wait(HAS_CREATURE(at.done));
		await shows(at.done, { word: "", line: "" });
	});
});

describe("the workspace's rows", () => {
	it("GIVEN the coordinator's chat WHEN a thread asks THEN its creature and how many need the person stand in place of its name, which is still there to be read out", async () => {
		const at = await workshop(world, [], [asking("Ship it?"), "I asked."]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "I asked.");
		await openChat(at.done);

		await shows(at.coordinator, { word: "", line: "1 needs you" });
		assert.equal(await browser.evaluate(HAS_CREATURE(at.coordinator)), true);
		assert.equal(await browser.evaluate(NAME_IS_SEEN(at.coordinator)), false);
		assert.equal(
			await browser.evaluate(`document.querySelector('[data-coding-row="${at.coordinator}"]').textContent`),
			"Coordinator",
		);
		const inOneLine = `(() => { const row = ${rowOf(at.coordinator)}.parentElement; return row.getBoundingClientRect().height < 60; })()`;
		assert.equal(await browser.evaluate(inOneLine), true);
	});

	it("GIVEN the coordinator's chat with a line WHEN it is renamed in the sidebar THEN the box stands beside the creature, in the same row", async () => {
		const at = await workshop(world, [], [asking("Ship it?"), "I asked."]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "I asked.");
		await openChat(at.coordinator);
		await shows(at.coordinator, { word: "", line: "1 needs you" });

		await browser.evaluate(
			`${rowOf(at.coordinator)}.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 200, clientY: 200, button: 2 }))`,
		);
		await browser.click('[data-coding-context-menu] [data-coding-action="pi.coding.rename"]');

		await browser.wait(`document.querySelector("[data-coding-rename]") !== null`);
		const box = await browser.box("[data-coding-rename]");
		const row = await browser.evaluate<{ top: number; bottom: number; left: number }>(
			`(() => { const { top, bottom, left } = ${rowOf(at.coordinator)}.parentElement.getBoundingClientRect(); return { top, bottom, left }; })()`,
		);
		assert.equal(box.y >= row.top && box.y + box.height <= row.bottom, true, JSON.stringify({ box, row }));
		assert.equal(box.x >= row.left + 60 && box.width > 60, true, JSON.stringify({ box, row }));
	});

	it("GIVEN a question and a failure WHEN the workspace is folded THEN its row says how many need the person, and open it doesn't", async () => {
		const at = await workshop(world, [], "fails", [asking("Ship it?"), "I asked."]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "no_model");
		await say(world, at.open, "Do it", "I asked.");
		await openChat(at.coordinator);
		await shows(at.open, { word: "Needs you", line: "Ship it?" });
		const said = `getComputedStyle(document.querySelector('[data-coding-row="${at.place}"]').parentElement.lastElementChild, "::before").content`;
		assert.equal(await browser.evaluate(said), "none");

		await browser.click(`[data-coding-fold="${at.place}"]`);

		await browser.wait(`${said} === '"2 need you"'`);
	});

	it("GIVEN a workspace without Your move WHEN a chat there asks THEN its rows are Roam's own", async () => {
		const at = await workshop(world, [], [asking("Ship it?"), "I asked."]);
		await say(world, at.done, "Do it", "I asked.");

		await openChat(at.done);

		await browser.wait(`document.querySelector('[data-coding-row="${at.done}"]') !== null`);
		await browser.wait(`document.body.innerText.includes("Ship it?")`);
		assert.equal(await browser.evaluate(HAS_CREATURE(at.done)), false);
	});
});

it("GIVEN a phone WHEN the drawer opens THEN the rows have their creatures, and nothing is wider than the screen", async () => {
	await browser.size(PHONE);
	const at = await workshop(
		world,
		[],
		[asking("Ship it, with a question long enough to need more than one line?"), "I asked."],
	);
	await addYourMove(world, at.place);
	await say(world, at.done, "Do it", "I asked.");
	await openChat(at.coordinator);

	await browser.click("[data-coding-rail-open]");

	await browser.wait(HAS_CREATURE(at.done));
	const inside = `[...document.querySelectorAll("[data-coding-rail] [data-coding-row]")].every((row) => row.parentElement.getBoundingClientRect().right <= innerWidth)`;
	assert.equal(await browser.evaluate(inside), true);
	assert.equal(await browser.evaluate("document.documentElement.scrollWidth"), PHONE.width);
});

/** An agent's answer that reads something, and then is at it for as long as a test looks. */
const READS_AND_GOES_ON = callAnswer("codemode", {
	code: "await tools.pi__things__workspace__things({}); await new Promise(() => undefined);",
});

const rowOf = (id: string) => `document.querySelector('[data-coding-row="${id}"]')`;
const HAS_CREATURE = (id: string) =>
	`getComputedStyle(${rowOf(id)}?.parentElement ?? document.body, "::before").backgroundImage.startsWith('url("data:image/svg')`;
const NAME_IS_SEEN = (id: string) =>
	`parseFloat(getComputedStyle(${rowOf(id)}.querySelector("[data-coding-row-name]")).fontSize) > 0`;

/** Waits until the row of chat `id` says `word` at its end and `line` under its name; `""`: nothing of ours. */
async function shows(id: string, { word, line }: { readonly word: string; readonly line: string }): Promise<void> {
	const said = (from: string) =>
		`(() => { const { content } = getComputedStyle(${rowOf(id)}?.parentElement${from} ?? document.body, "::after"); return content === "none" ? "" : JSON.parse(content); })()`;
	await browser.wait(
		`JSON.stringify([${said(`.querySelector("[data-coding-status]")`)}, ${said("")}]) === ${JSON.stringify(JSON.stringify([word, line]))}`,
	);
}

async function openChat(session: string): Promise<void> {
	await page.open(`/at/w/${session}?app=pi.coding.app`);
}
