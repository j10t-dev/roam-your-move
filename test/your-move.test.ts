// The list as its owner meets it: a full page on a real Roam with real agents' workers, since what it shows comes from
// three of Roam's parts and two other plugins. The cases share one Roam and one browser, each with a workspace of its own.

import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { after, afterEach, before, describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context, type SessionId } from "@earendil-works/pi-roam/v1";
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
import {
	addYourMove,
	askFromPluginCode,
	asking,
	hideFromAbove,
	modelAnswering,
	pluginFolders,
	say,
	settleAll,
	type World,
	workshop,
} from "./world.ts";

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

describe("the way from a question to its chat", () => {
	for (const { from, viewport } of [
		{ from: "the coordinator's chat", viewport: DESKTOP },
		{ from: "the very chat that asked", viewport: DESKTOP },
		{ from: "the coordinator's chat, on a phone", viewport: PHONE },
	])
		it(`GIVEN the list beside ${from} WHEN Open in chat is pressed THEN the chat shows the question lit up, and Back returns to the list`, async () => {
			await browser.size(viewport);
			const at = await workshop(world, [], [asking("Ship it?"), LONG_ANSWER]);
			await addYourMove(world, at.place);
			await say(world, at.done, "Do it", LONG_ANSWER_END);
			const start = from.startsWith("the very") ? at.done : at.coordinator;
			await openChat(start);
			await number(1);
			await browser.click(CHIP);

			await browser.click(OPEN_IN_CHAT);

			await litUp(at.done, "Ship it?");
			await browser.evaluate("history.back()");
			await browser.wait(`location.pathname.includes("/${start}")`);
			await summary("1 question · 1 finished");
			await browser.wait(`document.querySelector("[data-your-move]").checkVisibility()`);
		});

	it("GIVEN a question of a settled thread's WHEN Open in chat is pressed THEN its chat shows the question lit up", async () => {
		const at = await workshop(world, [], [asking("Ship it?"), "I asked."]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "I asked.");
		await settleAll(world, [at.done]);
		await openChat(at.coordinator);
		await browser.click(CHIP);

		await browser.click(OPEN_IN_CHAT);

		await litUp(at.done, "Ship it?");
	});

	it("GIVEN a question of a subagent's WHEN Open in chat is pressed THEN the subagent's own chat shows it lit up", async () => {
		const model = await modelAnswering(world, [asking("Ship it?"), "I asked."]);
		const helper = { name: "helper", task: "Ask.", model };
		const code = `return await tools.pi__subagents__tools__spawn(${JSON.stringify(helper)});`;
		const at = await workshop(world, [], [callAnswer("codemode", { code }), "My helper asks.", "It asked."]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "My helper asks.");
		await openChat(at.coordinator);
		await number(1);
		await browser.click(CHIP);

		await browser.click(OPEN_IN_CHAT);

		await litUp(at.done, "Ship it?");
	});

	it("GIVEN a question that stands in no chat WHEN the way to its chat is pressed THEN it said so before, and the chat opens", async () => {
		const at = await workshop(world, []);
		await addYourMove(world, at.place);
		await askFromPluginCode(world, at.done, "Renew the licence?");
		await openChat(at.coordinator);
		await browser.click(CHIP);
		await browser.wait(
			`document.querySelector("${QUESTION}")?.textContent.includes("The question itself isn't in it")`,
		);

		await browser.click(OPEN_IN_CHAT);

		await browser.wait(`location.pathname.endsWith("/${at.done}")`);
	});

	it("GIVEN a question whose row is closed WHEN the sign at its end is pressed THEN its chat shows it, without opening it in the list first", async () => {
		const at = await workshop(world, [], [asking("First?"), "I asked."], [asking("Second?"), "I asked too."]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "I asked.");
		await say(world, at.open, "Do it", "I asked too.");
		await openChat(at.coordinator);
		await number(2);
		await browser.click(CHIP);

		await browser.click(`${row(at.open)} [aria-label="Open in chat: Second?"]`);

		await litUp(at.open, "Second?");
	});

	it("GIVEN a thread at rest WHEN its row is pressed THEN its chat opens", async () => {
		const at = await workshop(world, [], ["All done."]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "All done.");
		await openChat(at.coordinator);
		await browser.click(CHIP);

		await browser.click(`${row(at.done)} a`);

		await browser.wait(`location.pathname.endsWith("/${at.done}")`);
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

describe("an agent opening the list for the person", () => {
	it("GIVEN a question in another thread of a workspace that hides what comes from above WHEN a thread's agent opens Your move by its id THEN the tab shows the question, and it can be answered there", async () => {
		const at = await workshop(world, [], [asking("Ship it?"), "I asked."], [OPENS_YOUR_MOVE, "It is in its tab."]);
		await hideFromAbove(world, at.place);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "I asked.");
		await openChat(at.open);

		await say(world, at.open, "Open your move", "It is in its tab.");

		await summary("1 question · 1 finished");
		await browser.click(`${QUESTION} [data-coding-answer="Yes"]`);
		await browser.click(`${QUESTION} button[type=submit]`);
		await summary("Nothing needs you · 2 finished");
	});

	it("GIVEN no threads' questions and nothing finished WHEN it is opened at the workspace itself THEN it says that nothing needs them", async () => {
		const at = await workshop(world, []);
		const list = await addYourMove(world, at.place);
		await settleAll(world, [at.done, at.open]);

		await page.open(`/at/w/${at.place}/t/${list}`);

		await summary("Nothing needs you");
	});

	it("GIVEN one added to a single chat, which has no threads WHEN it is opened THEN it says where to add it", async () => {
		const at = await workshop(world, []);
		const list = await addYourMove(world, at.done);

		await page.open(`/at/w/${at.done}/t/${list}`);

		await browser.wait(`document.body.innerText.includes("This chat's workspace has no Your move. Add it there")`);
	});
});

it("GIVEN a workspace without Your move WHEN a thread there asks THEN its chats show no number", async () => {
	const at = await workshop(world, [], [asking("Ship it?"), "I asked."]);
	await say(world, at.done, "Do it", "I asked.");

	await openChat(at.done);

	await browser.wait(`document.body.innerText.includes("Ship it?")`);
	assert.equal(await browser.evaluate(`document.querySelector("${CHIP}") === null`), true);
});

/** An agent's answer that opens the Your move it has, as agents open anything. */
const OPENS_YOUR_MOVE = callAnswer("codemode", {
	code: [
		"const list = await tools.pi__things__workspace__things({ kind: 'j10t__your_move__list' });",
		"return await tools.pi__things__workspace__open({ thing: list[0].thing });",
	].join("\n"),
});

/** Long enough that the question above it is out of sight at the chat's end. */
const LONG_ANSWER_END = "That was all.";
const LONG_ANSWER = `${"I have asked, and here is much more about it.\n\n".repeat(60)}${LONG_ANSWER_END}`;
const OPEN_IN_CHAT = "[data-your-move-question] [data-your-move-to-chat]";

/** Waits until `session`'s chat shows its message with `words`, in sight and lit up. */
async function litUp(session: SessionId, words: string): Promise<void> {
	await browser.wait(`location.pathname.includes("/${session}")`);
	await browser.wait(`(() => {
		const lit = document.querySelector("[data-reveal-entry]");
		if (!lit?.textContent.includes(${JSON.stringify(words)})) return false;
		const { top, bottom } = lit.getBoundingClientRect();
		return bottom > 0 && top < innerHeight;
	})()`);
}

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
