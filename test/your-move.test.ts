// The list as its owner meets it: a full page on a real Roam with real agents' workers, since what it shows comes from
// three of Roam's parts and two other plugins. The cases share one Roam and one browser, each with a workspace of its own.

import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { after, afterEach, before, describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context, type SessionId } from "@earendil-works/pi-roam/v1";
import {
	type Browser,
	DESKTOP,
	type OpenedPage,
	openPage,
	owner,
	PHONE,
	TEST_MODEL_PROVIDER,
} from "@earendil-works/pi-roam/v1/testing";
import { addYourMove, askFromPluginCode, asking, pluginFolders, say, type World, workshop } from "./world.ts";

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
	assert.deepEqual(browser.errors.splice(0), []);
});

describe("a question from a thread", () => {
	it("GIVEN a thread that asks WHEN the person answers it in the list beside the coordinator's chat THEN the thread has the answer, and the number goes", async () => {
		const at = await workshop(world, [], [asking("Ship it?"), "I asked.", "Shipping it."]);
		await addYourMove(world, at.place);
		await openChat(at.coordinator);
		await number(0);

		await say(world, at.done, "Do it", "I asked.");
		await number(1);
		await browser.click(CHIP);
		await summary("1 question · 1 finished");
		assert.equal(await text(row(at.done)), "Choose a shelf|Ship it?");
		assert.equal(await pose(at.done), "asks");

		await browser.click(`[data-your-move-question] [data-coding-answer="Yes"]`);
		await browser.click("[data-your-move-question] button[type=submit]");

		await summary("Nothing needs you · 2 finished");
		await number(0);
		await browser.wait(`${SAID(at.done)} === "Choose a shelf|Shipping it."`);
	});

	it("GIVEN two threads that ask, on a phone WHEN the list opens THEN both stand above the open question, and pressing the second opens it", async () => {
		await browser.size(PHONE);
		const at = await workshop(world, [], [asking("First?"), "I asked."], [asking("Second?"), "I asked too."]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "I asked.");
		await say(world, at.open, "Do it", "I asked too.");
		await openChat(at.coordinator);
		await number(2);

		await browser.click(CHIP);

		await browser.wait(`document.querySelector("${QUESTION}")?.textContent.includes("First?")`);
		const above = `document.querySelector('${row(at.open)}').getBoundingClientRect().bottom
			<= document.querySelector("${QUESTION}").getBoundingClientRect().top`;
		assert.equal(await browser.evaluate(above), true);
		assert.equal(await browser.evaluate("document.documentElement.scrollWidth"), PHONE.width);
		await browser.click(`${row(at.open)} button`);
		await browser.wait(`document.querySelector("${QUESTION}")?.textContent.includes("Second?")`);
	});
});

describe("a question asked by a plugin's own code", () => {
	it("GIVEN one at a thread, with no place in its chat WHEN the list opens THEN it stands under that thread's name and can be answered", async () => {
		const at = await workshop(world, []);
		await addYourMove(world, at.place);
		await askFromPluginCode(world, at.done, "Renew the licence?");
		await openChat(at.coordinator);
		await number(1);

		await browser.click(CHIP);

		await browser.wait(`${SAID(at.done)} === "Choose a shelf|Renew the licence?"`);
		await browser.click(`${QUESTION} [data-coding-answer="Yes"]`);
		await browser.click(`${QUESTION} button[type=submit]`);
		await number(0);
	});
});

describe("a thread at rest", () => {
	it("GIVEN a thread that finished WHEN the person opens it THEN it stays in the list until they settle it, and then is in Settled", async () => {
		const at = await workshop(world, [], ["All **done**: see the page."]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "see the page.");
		await openChat(at.done);
		await browser.click(CHIP);
		// What Coordinator keeps of it: the two plugins' contracts meet.
		await browser.wait(`${SAID(at.done)} === "Choose a shelf|All done: see the page."`);

		await browser.click(`[aria-label="Settle Choose a shelf"]`);

		await browser.wait(`document.querySelector('${row(at.done)}') === null`);
		await summary("Nothing needs you · 1 finished");
		await browser.click("[data-settled-fold]");
		await browser.wait(`document.querySelector('[data-settled] [data-coding-row="${at.done}"]') !== null`);
	});

	it("GIVEN a thread whose run failed WHEN the chat opens THEN it counts as the person's move", async () => {
		const at = await workshop(world, [], "fails");
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "no_model");
		await openChat(at.coordinator);

		await number(1);
		await browser.click(CHIP);

		await summary("1 failed · 1 finished");
		assert.equal(await pose(at.done), "failed");
	});
});

it("GIVEN a workspace without Your move WHEN a thread there asks THEN its chats show no number", async () => {
	const at = await workshop(world, [], [asking("Ship it?"), "I asked."]);
	await say(world, at.done, "Do it", "I asked.");

	await openChat(at.done);

	await browser.wait(`document.body.innerText.includes("Ship it?")`);
	assert.equal(await browser.evaluate(`document.querySelector("${CHIP}") === null`), true);
});

const CHIP = "[data-your-move-chip]";
const QUESTION = "[data-your-move-question]";
const row = (session: SessionId) => `[data-your-move-row="${session}"]`;
/** A row's name and line, as an expression in the page. */
const SAID = (session: SessionId) =>
	`[...(document.querySelectorAll('${row(session)} :is(a, button) > span > span') ?? [])].map((e) => e.textContent).join("|")`;
const text = (selector: string) =>
	browser.evaluate<string>(
		`[...document.querySelectorAll('${selector} :is(a, button) > span > span')].map((e) => e.textContent).join("|")`,
	);

async function openChat(session: SessionId): Promise<void> {
	await page.open(`/at/w/${session}?app=pi.coding.app`);
}

async function number(count: number): Promise<void> {
	await browser.wait(`document.querySelector("${CHIP}")?.dataset.yourMoveChip === "${count}"`);
}

async function summary(words: string): Promise<void> {
	await browser.wait(`document.querySelector("[data-your-move-summary]")?.textContent === ${JSON.stringify(words)}`);
}

function pose(session: SessionId): Promise<string> {
	return browser.evaluate(`document.querySelector('${row(session)} svg').dataset.pose`);
}
