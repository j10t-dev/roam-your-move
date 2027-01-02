// The list as its owner meets it: a full page on a real Roam with real agents' workers, since what it shows comes from
// three of Roam's parts and two other plugins. The cases share one Roam and one browser, each with a workspace of its own.

import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { after, afterEach, before, describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context, type SessionId, until } from "@earendil-works/pi-roam/v1";
import {
	type Browser,
	callAnswer,
	DESKTOP,
	type OpenedPage,
	openPage,
	owner,
	PHONE,
	TEST_MODEL_PROVIDER,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import type { Work } from "../contract.ts";
import {
	addYourMove,
	answerQuestionOf,
	askFromPluginCode,
	asking,
	askingForLater,
	hideFromAbove,
	modelAnswering,
	offersYourMove,
	pluginFolders,
	questionOf,
	removeWorkspaces,
	resolvedIn,
	SAYS_READY,
	say,
	settleAll,
	snoozeFor,
	startWork,
	threadsIn,
	type World,
	withWork,
	workshop,
} from "./world.ts";

/** Roam's warning about what a page holds and never drew: on a busy machine a case can leave before all has loaded. */
const LEFT_WHILE_LOADING = /warning: pi-roam: .* but never uses it/;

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
	await removeWorkspaces(world);
	await browser.size(DESKTOP);
	assert.deepEqual(
		browser.errors.splice(0).filter((error) => !LEFT_WHILE_LOADING.test(error)),
		[],
	);
});

describe("a question from a thread", () => {
	it("GIVEN a thread that asks WHEN the person goes to it from the list and answers THEN the thread has the answer, and the number goes", async () => {
		const at = await workshop(world, [], [asking("Ship it?"), "I asked.", "Shipping it."]);
		await addYourMove(world, at.place);
		await openChat(at.coordinator);
		await number(0);

		await say(world, at.done, "Do it", "I asked.");
		await number(1);
		await browser.click(CHIP);
		await summary("1 needs you");
		assert.equal(await text(row(at.done)), "Choose a shelf|Ship it?");
		assert.equal(await mark(at.done), "!");

		await browser.click(`${row(at.done)} a`);
		await litUp(at.done, "Ship it?");
		await answerQuestionOf(world, at.done, "Yes");

		await summary("Nothing needs you");
		await number(0);
		await openChat(at.done);
		await browser.wait(`document.body.innerText.includes("Shipping it.")`);
	});

	it("GIVEN a long need, on a phone WHEN the list opens THEN all of it can be read, and the number stands at the top and in the list, not on the tab", async () => {
		await browser.size(PHONE);
		const need = "Open the page of the finger splint and say what is still missing there";
		const at = await workshop(world, [], [asking(need), "I asked."]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "I asked.");
		await openChat(at.coordinator);
		await number(1);
		await browser.click(CHIP);
		await browser.wait(`${SAID(at.done)} === "Choose a shelf|${need}"`);

		const line = `document.querySelector('${row(at.done)} a > span:nth-child(2) > span:last-child')`;
		assert.equal(await browser.evaluate(`${line}.scrollWidth <= ${line}.clientWidth`), true);
		assert.equal(await browser.evaluate(`${line}.scrollHeight <= ${line}.clientHeight`), true);
		const tabs = `[...document.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent)`;
		assert.equal(await browser.evaluate(`${tabs}.some((name) => name.includes("Your move"))`), true);
		assert.equal(await browser.evaluate(`${tabs}.some((name) => name.includes("(1)"))`), false);
	});

	it("GIVEN two threads that ask, on a phone WHEN a row is pressed THEN its question shows in its chat, and one press leads back to the list", async () => {
		await browser.size(PHONE);
		const at = await workshop(world, [], [asking("First?"), "I asked."], [asking("Second?"), "I asked too."]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "I asked.");
		await say(world, at.open, "Do it", "I asked too.");
		await openChat(at.coordinator);
		await number(2);
		await browser.click(CHIP);
		await browser.wait(`document.querySelector('${row(at.open)}') !== null`);
		assert.equal(await browser.evaluate("document.documentElement.scrollWidth"), PHONE.width);

		await browser.click(`${row(at.open)} a`);

		await litUp(at.open, "Second?");
		await browser.click(CHIP);
		await summary("2 need you");
		await browser.wait(`document.querySelector("[data-your-move]").checkVisibility()`);
	});
});

it("GIVEN a single question WHEN the list opens THEN it is only a row, and a press leads to it in its chat, where the list stands beside it", async () => {
	const at = await workshop(world, [], [asking("Ship it?"), "I asked."]);
	await addYourMove(world, at.place);
	await say(world, at.done, "Do it", "I asked.");
	await openChat(at.coordinator);
	await number(1);
	await browser.click(CHIP);
	await summary("1 needs you");
	await browser.wait(`${SAID(at.done)} === "Choose a shelf|Ship it?"`);
	assert.equal(await browser.evaluate(`document.querySelector("${QUESTION}") === null`), true);

	await browser.click(`${row(at.done)} a`);

	await litUp(at.done, "Ship it?");
	await browser.wait(`document.querySelector("[data-your-move]")?.checkVisibility() ?? false`);
	await summary("1 needs you");
	await litUp(at.done, "Ship it?");
});

describe("the way from a question to its chat", () => {
	it("GIVEN the list beside the very chat that asked WHEN its row is pressed THEN the chat goes to the question, and the list stays", async () => {
		const at = await workshop(world, [], [asking("Ship it?"), LONG_ANSWER]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", LONG_ANSWER_END);
		await openChat(at.done);
		await number(1);
		await browser.click(CHIP);

		await browser.click(`${row(at.done)} a`);

		await litUp(at.done, "Ship it?");
		await browser.wait(`document.querySelector("[data-your-move]").checkVisibility()`);
	});

	it("GIVEN a row that led to its chat WHEN the person goes back THEN the list is there again", async () => {
		const at = await workshop(world, [], [asking("Ship it?"), LONG_ANSWER]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", LONG_ANSWER_END);
		await openChat(at.coordinator);
		await browser.click(CHIP);
		await browser.click(`${row(at.done)} a`);
		await litUp(at.done, "Ship it?");

		await browser.evaluate("history.go(-1)");

		await browser.wait(`document.querySelector("[data-your-move]")?.checkVisibility() ?? false`);
		await summary("1 needs you");
	});

	it("GIVEN a question of a settled thread's WHEN its row is pressed THEN its chat shows the question lit up", async () => {
		const at = await workshop(world, [], [asking("Ship it?"), "I asked."]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "I asked.");
		await settleAll(world, [at.done]);
		await openChat(at.coordinator);
		await browser.click(CHIP);

		await browser.click(`${row(at.done)} a`);

		await litUp(at.done, "Ship it?");
	});

	it("GIVEN a question of a subagent's WHEN its row is pressed THEN the subagent's own chat shows it lit up", async () => {
		const model = await modelAnswering(world, [asking("Ship it?"), "I asked."]);
		const helper = { name: "helper", task: "Ask.", model };
		const code = `return await tools.pi__subagents__tools__spawn(${JSON.stringify(helper)});`;
		const at = await workshop(world, [], [callAnswer("codemode", { code }), "My helper asks.", "It asked."]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "My helper asks.");
		await openChat(at.coordinator);
		await number(1);
		await browser.click(CHIP);

		await browser.click(`${row(at.done)} a`);

		await litUp(at.done, "Ship it?");
	});

	it("GIVEN a question that stands in no chat WHEN the way to its chat is pressed THEN it said so before, and the chat opens", async () => {
		const at = await workshop(world, []);
		await addYourMove(world, at.place);
		await askFromPluginCode(world, at.done, "Renew the licence?");
		await openChat(at.coordinator);
		await browser.click(CHIP);
		await browser.click(`${row(at.done)} button`);
		await browser.wait(
			`document.querySelector("${QUESTION}")?.textContent.includes("The question itself isn't in it")`,
		);

		await browser.click(OPEN_IN_CHAT);

		await browser.wait(`location.pathname.endsWith("/${at.done}")`);
	});

	it("GIVEN a thread at rest WHEN its row is pressed THEN its chat opens", async () => {
		const at = await workshop(world, [], ["All done."]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "All done.");
		await openChat(at.coordinator);
		await browser.click(CHIP);

		await pressFold("finished");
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
		await browser.click(`${row(at.done)} button`);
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
		await pressFold("finished");
		await browser.wait(`${SAID(at.done)} === "Choose a shelf|At rest"`);
		// Known from Coordinator, whose contract this one's copy meets: its own chat is no thread.
		assert.equal(await browser.evaluate(`document.querySelector('${row(at.coordinator)}') === null`), true);

		await browser.click(`[aria-label="Settle Choose a shelf"]`);

		await browser.wait(`document.querySelector('${row(at.done)}') === null`);
		await summary("Nothing needs you");
		await browser.click("[data-settled-fold]");
		await browser.wait(`document.querySelector('[data-settled] [data-coding-row="${at.done}"]') !== null`);
		// For the coordinator's agent it is over too.
		await resolvedIn(world, at.place, at.done);
	});

	it("GIVEN a thread whose run failed WHEN the list opens THEN it says why, can't be put away unread, and a press opens the chat", async () => {
		const at = await workshop(world, [], "fails");
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "no_model");
		await openChat(at.coordinator);

		await number(1);
		await browser.click(CHIP);

		await summary("1 needs you");
		assert.equal(await mark(at.done), "!");
		await browser.wait(`${SAID(at.done)} === "Choose a shelf|No model available"`);
		assert.equal(
			await browser.evaluate(`document.querySelector('[aria-label="Settle Choose a shelf"]') === null`),
			true,
		);

		await browser.click(`${row(at.done)} a`);

		await browser.wait(`location.pathname.endsWith("/${at.done}")`);
	});
});

const GOOD = ["It's good\nThen: it is settled and done.", "Something's not right\nThen: it goes back to work."];

describe("the work", () => {
	it("GIVEN open work of a chat at work, one at rest and one that failed WHEN agents look from a thread and from the coordinator's chat THEN both are told how each stands", async () => {
		const LOOK = callAnswer("codemode", {
			code: "return (await tools.j10t__your_move__list__look({})).map(({ id, now }) => id + ' is ' + now).join(', ');",
		});
		// It is told of each piece of work the person adds, and looks then too.
		const looks = Array.from({ length: 4 }, () => [LOOK, "Looked from the chat."]).flat();
		const at = await workshop(world, looks, [LOOK, "Looked from the thread."]);
		const list = await addYourMove(world, at.place);
		const [busy, broken] = await threadsIn(world, at.place, [
			{ name: "Busy", answers: [callAnswer("bash", { command: "sleep 30" })] },
			{ name: "Broken", answers: "fails" },
		]);
		await withWork(world, { place: at.place, list }, async (plan, ctx) => {
			await plan.change({ id: "busy", title: "Busy", chats: [busy!] }, ctx);
			await plan.change({ id: "rests", title: "Rests", chats: [at.open] }, ctx);
			await plan.change({ id: "broken", title: "Broken", chats: [broken!] }, ctx);
		});
		await say(world, broken!, "Do it", "no_model");
		await startWork(world, busy!, "Do it");
		await openChat(at.coordinator);
		await browser.click(CHIP);
		await browser.wait(`${workRow("busy")}?.textContent.startsWith("BusyRunning")`);
		await browser.wait(`${workRow("rests")}?.textContent === "2RestsWrite the notes has it"`);
		assert.equal(await browser.evaluate(`document.querySelectorAll("[data-your-move] [data-pose]").length`), 1);

		const stands = "busy is being worked on, rests is nobody is on it, broken is failed";
		await say(world, at.coordinator, "Look", stands);
		await say(world, at.done, "Look", stands);
	});

	it("GIVEN a chat without work of its own WHEN its agent reads THEN the list says so", async () => {
		const reads = callAnswer("codemode", {
			code: "await tools.pi__things__workspace__things({}); await new Promise(() => undefined);",
		});
		const at = await workshop(world, [], [reads]);
		await addYourMove(world, at.place);
		await openChat(at.coordinator);
		await browser.click(CHIP);

		await startWork(world, at.done, "Do it");

		await browser.wait(`[...document.querySelectorAll('[data-pose="reading"]')].length === 1`);
		await browser.wait(`document.body.innerText.includes("Reading")`);
	});

	it("GIVEN four things to try WHEN the list opens THEN three are asked, the fourth stands under In use and can be answered there, and an answer lets it in", async () => {
		const at = await workshop(world, []);
		const list = await addYourMove(world, at.place);
		const names = ["First", "Second", "Third", "Fourth"];
		const threads = await threadsIn(
			world,
			at.place,
			names.map((name) => ({ name, answers: [asking(`Try it: turn ${name}.`, GOOD), "I asked.", "Good."] })),
		);
		await withWork(world, { place: at.place, list }, async (plan, ctx) => {
			for (const [n, title] of names.entries())
				await plan.change({ id: title.toLowerCase(), title, standing: "in-use", chats: [threads[n]!] }, ctx);
		});
		for (const thread of threads) await say(world, thread, "Do it", "I asked.");
		await withWork(world, { place: at.place, list }, async (plan, ctx) => {
			assert.deepEqual(
				(await plan.look({}, ctx)).map(({ now }) => now),
				["your turn", "your turn", "your turn", "asked later"],
			);
		});
		await openChat(at.coordinator);
		await number(3);
		await browser.click(CHIP);
		await summary("3 need you");
		await browser.wait(`${SAID(threads[0]!)} === "First|Turn First."`);
		const fourth = `[data-your-move-part="in-use"] ${row(threads[3]!)}`;
		await browser.wait(`document.querySelector('${fourth}')?.textContent === "FourthYou'll be asked later"`);

		assert.equal(await browser.evaluate(`document.querySelector('${fourth} a') !== null`), true);
		await answerQuestionOf(world, threads[0]!, GOOD[0]!);

		await browser.wait(`document.querySelector('[data-your-move-part="yours"] ${row(threads[3]!)}') !== null`);
		await number(3);
	});

	it("GIVEN work being built, next, waiting and done WHEN the list opens THEN it is numbered in its order, says what each is for and how far it is, and only the chat at work has a creature", async () => {
		const at = await workshop(world, [], [callAnswer("bash", { command: "sleep 30" })]);
		const list = await addYourMove(world, at.place);
		await withWork(world, { place: at.place, list }, async (plan, ctx) => {
			await plan.change({ id: "shelf", title: "Shelf", note: "Room for books\nOak.", chats: [at.done] }, ctx);
			await plan.change({ id: "sign", title: "Sign", note: "People find the shop", waitsFor: "till" }, ctx);
			await plan.change({ id: "till", title: "Till", chats: [at.open] }, ctx);
			await plan.change({ id: "van", title: "Van", standing: "done" }, ctx);
		});
		await startWork(world, at.done, "Do it");
		await openChat(at.coordinator);
		await browser.click(CHIP);

		await titles(["Shelf", "Sign", "Till"]);
		await browser.wait(`document.querySelector("[data-your-move-progress]")?.textContent === "1 of 4 done"`);
		await browser.wait(`${workRow("shelf")}?.textContent.startsWith("ShelfRoom for books")`);
		await browser.wait(`${workRow("sign")}?.textContent === "2SignPeople find the shop"`);
		assert.deepEqual(
			await browser.evaluate(
				`[...document.querySelectorAll("[data-your-move] [data-pose]")].map((e) => e.dataset.pose)`,
			),
			["running"],
		);

		await browser.click(`[data-your-move-work="sign"] button`);
		await browser.wait(
			`document.querySelector('[data-your-move-details="sign"]')?.textContent.includes("Waits for: Till")`,
		);
	});

	it("GIVEN a chat with two pieces of work that asks about one WHEN the list opens THEN only that one has the sign, and the other is just next", async () => {
		const at = await workshop(world, [], [asking("Try it: open a tab.", GOOD), "I asked."]);
		const list = await addYourMove(world, at.place);
		await withWork(world, { place: at.place, list }, async (plan, ctx) => {
			await plan.change({ id: "tabs", title: "Tabs open", standing: "in-use", chats: [at.done] }, ctx);
			await plan.change({ id: "strip", title: "Tab strip", chats: [at.done] }, ctx);
		});
		await say(world, at.done, "Do it", "I asked.");
		const question = await questionOf(world, at.done);
		await withWork(world, { place: at.place, list }, (plan, ctx) => plan.change({ id: "tabs", question }, ctx));
		await openChat(at.coordinator);
		await browser.click(CHIP);

		await browser.wait(`${workRow("tabs")}?.textContent.startsWith("!Tabs openOpen a tab.")`);
		await browser.wait(`${workRow("strip")}?.textContent === "1Tab stripChoose a shelf has it"`);
		assert.equal(await browser.evaluate(`document.querySelectorAll("[data-your-move] [data-pose]").length`), 0);
	});

	it("GIVEN a question that waits for a print WHEN its agent puts it off, and later says that it is ready THEN it is quiet and can be read, and then it calls", async () => {
		const answers = [askingForLater("Try it: put the splint on.", GOOD), "I asked.", SAYS_READY, "It is printed."];
		const at = await workshop(world, [], answers);
		const list = await addYourMove(world, at.place);
		await withWork(world, { place: at.place, list }, async (plan, ctx) => {
			await plan.change({ id: "fit", title: "Fit check", standing: "in-use", chats: [at.done] }, ctx);
		});
		await say(world, at.done, "Do it", "fit is coming up");
		await openChat(at.coordinator);
		await browser.click(CHIP);

		await summary("Nothing needs you");
		await number(0);
		const quiet = `[data-your-move-part="coming"] [data-your-move-work="fit"]`;
		await browser.wait(
			`/^Fit checkAbout .*\\d\\d:\\d\\d, when Plate F is printed$/.test(document.querySelector('${quiet}')?.textContent)`,
		);
		assert.equal(await mark(at.done), "");
		assert.equal(await browser.evaluate(`document.querySelector('${quiet} a') !== null`), true);

		// The reader may put it off for longer than its agent did.
		await snoozeFor(world, { place: at.place, list }, { kind: "work", id: "fit" }, 24);
		await browser.wait(`document.querySelector('${quiet}')?.textContent.startsWith("Fit checkSnoozed until")`);
		await browser.click(`${quiet} [data-your-move-wake]`);
		await browser.wait(`document.querySelector('${quiet}')?.textContent.startsWith("Fit checkAbout")`);

		await say(world, at.done, "Is it printed?", "It is printed.");

		await number(1);
		await browser.wait(`${SAID(at.done)} === "Fit check|Put the splint on."`);
		assert.equal(await mark(at.done), "!");
	});

	it("GIVEN a question put off that is about no work WHEN the person answers it early THEN nothing of it is kept", async () => {
		const at = await workshop(world, [], [askingForLater("Does it fit?"), "I asked.", "Thanks."]);
		const list = await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "I asked.");
		const keeps = (many: number) =>
			withWork(world, { place: at.place, list }, (plan, ctx) =>
				until(plan.later, (later) => later.length === many, within(`${many} put off`, ctx)),
			);
		await keeps(1);

		await answerQuestionOf(world, at.done, "Yes");

		await keeps(0);
	});

	it("GIVEN rows with a sign and rows without WHEN the list opens THEN every heading, name and box begins at one line, and the signs stand left of it", async () => {
		const at = await workshop(
			world,
			[],
			[asking("Ship it?"), "I asked."],
			[callAnswer("bash", { command: "sleep 30" })],
		);
		const list = await addYourMove(world, at.place);
		await withWork(world, { place: at.place, list }, async (plan, ctx) => {
			await plan.change({ id: "shelf", title: "Shelf", chats: [at.open] }, ctx);
			await plan.change({ id: "sign", title: "Sign" }, ctx);
			await plan.change({ id: "till", title: "Till", standing: "in-use" }, ctx);
		});
		await say(world, at.done, "Do it", "I asked.");
		await startWork(world, at.open, "Do it");
		await openChat(at.coordinator);
		await browser.click(CHIP);
		await browser.wait(`document.querySelector("[data-your-move] [data-pose]") !== null`);
		await browser.wait(`${SAID(at.done)} === "Choose a shelf|Ship it?"`);

		const starts = (selector: string) =>
			browser.evaluate<number[]>(
				`[...new Set([...document.querySelectorAll('[data-your-move] ${selector}')].map((e) => Math.round(e.getBoundingClientRect().left)))]`,
			);
		const [line, ...others] = await starts(":is(h3, [data-your-move-work] button > span:nth-child(2))");
		assert.deepEqual(others, []);
		assert.deepEqual(await starts("[data-your-move-row] :is(a, button) > span:nth-child(2)"), [line]);
		const ends = `[...document.querySelectorAll("[data-your-move] [data-your-move-mark]")].every((e) => e.getBoundingClientRect().right <= ${line})`;
		assert.equal(await browser.evaluate(ends), true);
		assert.equal(
			await browser.evaluate(
				`(() => { const e = document.querySelector("[data-your-move]"); return e.scrollWidth <= e.clientWidth; })()`,
			),
			true,
		);
	});

	it("GIVEN a question above more work than fits, on a phone WHEN scrolled down THEN the number stays in sight, and a press on Show leads back to it", async () => {
		await browser.size(PHONE);
		const at = await workshop(world, [], [asking("Ship it?"), "I asked."]);
		const list = await addYourMove(world, at.place);
		await withWork(world, { place: at.place, list }, async (plan, ctx) => {
			for (let n = 1; n <= 30; n++) await plan.change({ id: `work-${n}`, title: `Work ${n}` }, ctx);
		});
		await say(world, at.done, "Do it", "I asked.");
		await openChat(at.coordinator);
		await browser.click(CHIP);
		await titles(Array.from({ length: 30 }, (_, n) => `Work ${n + 1}`));
		const back = `document.querySelector("[data-your-move-back]")`;
		assert.equal(await browser.evaluate(`${back} === null`), true);

		await browser.evaluate(`document.querySelector("[data-your-move]").scrollTo({ top: 900 })`);

		await browser.wait(`${back} !== null`);
		const line = `document.querySelector("[data-your-move-summary]")`;
		const isSeen = `(() => { const { left, top, height } = ${line}.getBoundingClientRect(); return document.elementFromPoint(left + 2, top + height / 2) === ${line}; })()`;
		assert.equal(await browser.evaluate(isSeen), true);
		const ends = (selector: string) =>
			browser.evaluate<number>(`Math.round(document.querySelector('${selector}').getBoundingClientRect().right)`);
		// Nothing that passes under the line shows beside it.
		assert.equal(await ends("[data-your-move] > :has([data-your-move-summary])"), await ends("[data-your-move-row]"));
		await browser.click("[data-your-move-back]");
		await browser.wait(`${back} === null`);
		assert.equal(await browser.evaluate(`document.querySelector("[data-your-move]").scrollTop`), 0);
		assert.equal(await browser.evaluate(`document.activeElement.closest('${row(at.done)}') !== null`), true);
	});

	it("GIVEN live work whose chat asks WHEN the person answers THEN it stands in the build order with what they chose while the chat is at it", async () => {
		const answers = [asking("Which wall?", ["1.6 mm (recommended)\nHolds longer.", "1.2 mm"]), "I asked."];
		const at = await workshop(world, [], [...answers, callAnswer("bash", { command: "sleep 30" })]);
		const list = await addYourMove(world, at.place);
		await withWork(world, { place: at.place, list }, async (plan, ctx) => {
			await plan.change(
				{ id: "ring", title: "Ring", note: "Fits your finger", standing: "in-use", chats: [at.done] },
				ctx,
			);
		});
		await say(world, at.done, "Do it", "I asked.");
		await openChat(at.coordinator);
		await browser.click(CHIP);
		await summary("1 needs you");

		await answerQuestionOf(world, at.done, "1.6 mm (recommended)\nHolds longer.");

		await summary("Nothing needs you");
		await browser.wait(
			`document.querySelector('[data-your-move-part="going"] [data-your-move-work="ring"]')?.textContent.startsWith("Ring1.6 mm, as you chose")`,
		);
		assert.equal(await browser.evaluate(`document.querySelectorAll('[data-your-move-row="${at.done}"]').length`), 1);
	});

	it("GIVEN work that needs the person WHEN they snooze it until tomorrow THEN it is quiet, whatever its chat asks or says, and one press brings it back", async () => {
		const readies = callAnswer("codemode", {
			code: [
				"const before = (await tools.j10t__your_move__list__look({}))[0];",
				"await tools.j10t__your_move__list__ready({ question: before.questions[0] });",
				"await tools.pi__things__workspace__ask({ question: 'Which lid?', choices: ['Flat', 'Round'] });",
				"const { now, snoozedUntil } = (await tools.j10t__your_move__list__look({}))[0];",
				"return 'It is ' + now + ' ' + (snoozedUntil > Date.now());",
			].join("\n"),
		});
		const at = await workshop(world, [], [asking("Which base?"), "I asked.", readies, "I asked again."]);
		const list = await addYourMove(world, at.place);
		await withWork(world, { place: at.place, list }, async (plan, ctx) => {
			await plan.change({ id: "tablets", title: "Tablets", chats: [at.done] }, ctx);
		});
		await say(world, at.done, "Do it", "I asked.");
		await openChat(at.coordinator);
		await number(1);
		await browser.click(CHIP);

		await snoozeFor(world, { place: at.place, list }, { kind: "work", id: "tablets" }, 24);

		await summary("Nothing needs you");
		await number(0);
		const quiet = `document.querySelector('[data-your-move-part="coming"] [data-your-move-work="tablets"]')`;
		await browser.wait(`${quiet}?.textContent.startsWith("TabletsSnoozed until")`);
		await say(world, at.done, "Go on", "It is snoozed true");
		await number(0);
		assert.equal(await browser.evaluate(`document.querySelectorAll('[data-your-move-work="tablets"]').length`), 1);

		await browser.click("[data-your-move-wake]");

		await number(2);
		assert.equal(await mark(at.done), "!");
	});

	it("GIVEN a failed thread, on a phone WHEN the person snoozes it THEN it is quiet and says until when", async () => {
		await browser.size(PHONE);
		const at = await workshop(world, [], "fails");
		const list = await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "no_model");
		await openChat(at.coordinator);
		await number(1);
		await browser.click(CHIP);

		await snoozeFor(world, { place: at.place, list }, { kind: "chat", session: at.done }, 1);

		await number(0);
		await browser.wait(`${SAID(at.done)}.startsWith("Choose a shelf|Snoozed until ")`);
	});

	it("GIVEN work an agent finished and work that waits for other WHEN the list opens THEN the first stands under what is in use and nowhere above, and the other stands under what it waits for", async () => {
		const finish = callAnswer("codemode", {
			code: [
				"const { change } = { change: tools.j10t__your_move__list__change };",
				"await change({ id: 'lid', title: 'Lid', note: 'Keeps dust out', standing: 'in-use' });",
				"await change({ id: 'paint', title: 'Paint' });",
				"await change({ id: 'photo', title: 'Photo', waitsFor: 'paint' });",
				"await tools.badlogic__coordinator__coordinator__note({ line: '3 of 5: mixing the colour' });",
				"await new Promise(() => undefined);",
			].join("\n"),
		});
		const at = await workshop(world, [], [finish]);
		const list = await addYourMove(world, at.place);
		await startWork(world, at.done, "Do it");
		await openChat(at.coordinator);
		await browser.click(CHIP);

		const lid = `document.querySelector('[data-your-move-part="in-use"] [data-your-move-work="lid"]')`;
		await browser.wait(`${lid}?.textContent === "LidKeeps dust out"`);
		assert.equal(await browser.evaluate(`document.querySelectorAll('[data-your-move-work="lid"]').length`), 1);
		await browser.wait(
			`document.querySelector('[data-your-move-waits="photo"]')?.textContent === "↳Photo waits for this"`,
		);
		await withWork(world, { place: at.place, list }, (plan, ctx) =>
			plan.change({ id: "paint", chats: [at.done] }, ctx),
		);
		await browser.wait(`${workRow("paint")}?.textContent === "PaintMixing the colour3 of 5"`);
	});

	it("GIVEN work that shows a widget WHEN its row is opened THEN it says what it is, shows the widget as high as that says, and where it stands, and the dots change none of it", async () => {
		const html =
			"<p>Six tablets</p><script>parent.postMessage({ channel: 'j10t.your-move', kind: 'height', height: 212 }, '*')</script>";
		const shows = callAnswer("codemode", {
			code: [
				`const { widget } = await tools.pi__html_widgets__widget__make({ name: 'Tablets', html: ${JSON.stringify(html)} });`,
				"await tools.j10t__your_move__list__change({ id: 'sizes', shows: widget });",
				"return 'It shows.';",
			].join("\n"),
		});
		const at = await workshop(world, [], [shows, "It is in the row."]);
		const list = await addYourMove(world, at.place);
		await withWork(world, { place: at.place, list }, async (plan, ctx) => {
			const note = "Nobody guesses a size\n\nWhat you have measured is in one list.";
			await plan.change({ id: "sizes", title: "Measured once", note, chats: [at.done] }, ctx);
		});
		await say(world, at.done, "Show it", "It is in the row.");
		await openChat(at.coordinator);
		await browser.click(CHIP);
		await browser.wait(`${workRow("sizes")} !== null`);
		assert.equal(await browser.evaluate(`document.querySelector("[data-your-move] iframe") === null`), true);

		await browser.click(`[data-your-move-work="sizes"] button`);

		const shown = `document.querySelector('[data-your-move-details="sizes"] [data-your-move-shows]')`;
		await browser.wait(`${shown}?.querySelector("iframe")?.getBoundingClientRect().height === 212`);
		const opened = `document.querySelector('[data-your-move-details="sizes"]').textContent`;
		assert.match(
			String(await browser.evaluate(opened)),
			/^What you have measured is in one list\..*Where it standsChoose a shelf has it\. It isn't at work now\./,
		);
		assert.equal(
			await browser.evaluate(`${shown}.querySelector("[data-html-widgets-version]").checkVisibility()`),
			false,
		);
		await browser.evaluate(`${shown}.querySelector("iframe").dataset.same = "yes"`);
		await browser.click('[data-your-move-details="sizes"] [data-your-move-more]');
		await browser.wait(`document.querySelector('[role="menuitem"]') !== null`);
		assert.equal(await browser.evaluate(`${shown}.querySelector("iframe").dataset.same`), "yes");
	});

	it("GIVEN a thread that Coordinator has a line of WHEN the list opens THEN its work shows what its agent says of it, and none of a message to it", async () => {
		const note = callAnswer("codemode", {
			code: "await tools.badlogic__coordinator__coordinator__note({ line: 'Words for the coordinator' }); return 'Noted.';",
		});
		const at = await workshop(world, [], [note, callAnswer("bash", { command: "sleep 30" })], [note, "Noted it."]);
		const list = await addYourMove(world, at.place);
		await withWork(world, { place: at.place, list }, async (plan, ctx) => {
			const about = "Turns without a squeak.\nThen it gets paint.";
			await plan.change({ id: "shelf", title: "The shelf", note: about, chats: [at.done] }, ctx);
		});
		await say(world, at.open, "Do it", "Noted it.");
		await startWork(world, at.done, "Message to a thread");
		await openChat(at.coordinator);
		await browser.click(CHIP);

		await pressFold("finished");
		await browser.wait(`${SAID(at.done)} === "The shelf|Words for the coordinator"`);
		await browser.wait(`${SAID(at.open)} === "Write the notes|At rest"`);
	});

	it("GIVEN work a thread asks about WHEN the person says it's good with no page open THEN the work is done by their word", async () => {
		const at = await workshop(world, [], [asking("Try it: turn the shelf.", GOOD), "I asked.", "Good."]);
		const list = await addYourMove(world, at.place);
		await withWork(world, { place: at.place, list }, async (plan, ctx) => {
			await plan.change({ id: "shelf", title: "The shelf", standing: "in-use", chats: [at.done] }, ctx);
		});
		await say(world, at.done, "Do it", "I asked.");
		await withWork(world, { place: at.place, list }, async (plan, ctx) => {
			assert.deepEqual(
				(await plan.look({}, ctx)).map(({ id, now }) => [id, now]),
				[["shelf", "your turn"]],
			);
		});

		await answerQuestionOf(world, at.done, GOOD[0]!);

		await withWork(world, { place: at.place, list }, async (plan, ctx) => {
			const done = (work: readonly Work[]) => work[0]?.standing.kind === "done";
			const [shelf] = await until(plan.work, done, within("the work done", ctx));
			assert.deepEqual([shelf?.standing.kind === "done" && shelf.standing.by, shelf?.questions], ["person", []]);
		});
	});

	it("GIVEN work a thread asks about WHEN the list opens THEN it stands under the work's own name, and It's good moves it to Done", async () => {
		const at = await workshop(world, [], [asking("Try it: turn the shelf.", GOOD), "I asked.", "Good."]);
		const list = await addYourMove(world, at.place);
		await withWork(world, { place: at.place, list }, async (plan, ctx) => {
			await plan.change({ id: "shelf", title: "The shelf", standing: "in-use", chats: [at.done] }, ctx);
		});
		await say(world, at.done, "Do it", "I asked.");
		await openChat(at.coordinator);
		await number(1);
		await browser.click(CHIP);
		await browser.wait(`${SAID(at.done)} === "The shelf|Turn the shelf."`);

		await answerQuestionOf(world, at.done, GOOD[0]!);

		await pressFold("done");
		await browser.wait(`${workRow("shelf")}?.textContent.includes("you said it's good")`);
	});

	it("GIVEN two pieces of work WHEN the person adds one, moves it to the top, renames it and puts it off THEN the list keeps each", async () => {
		const at = await workshop(world, []);
		const list = await addYourMove(world, at.place);
		await withWork(world, { place: at.place, list }, async (plan, ctx) => {
			await plan.change({ id: "a", title: "Saw the boards" }, ctx);
			await plan.change({ id: "b", title: "Paint them", note: "Green." }, ctx);
		});
		await openChat(at.coordinator);
		await browser.click(CHIP);

		await browser.click("[data-your-move-add]");
		await browser.call("Input.insertText", { text: "Buy screws" });
		await enter();
		await titles(["Saw the boards", "Paint them", "Buy screws"]);
		await press("3Buy screwsThe coordinator has it");
		const isSeen = `[...document.querySelectorAll("[data-your-move-details] button")].find((e) => e.textContent === "Move up").getBoundingClientRect().width > 10`;
		assert.equal(await browser.evaluate(isSeen), false);
		for (let n = 0; n < 9 && !(await browser.evaluate(isSeen)); n++)
			for (const type of ["keyDown", "keyUp"])
				await browser.call("Input.dispatchKeyEvent", { type, key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
		assert.equal(await browser.evaluate(isSeen), true);
		await press("Move up");
		await titles(["Saw the boards", "Buy screws", "Paint them"]);
		await press("Move up");
		await titles(["Buy screws", "Saw the boards", "Paint them"]);
		await press("Move down");
		await titles(["Saw the boards", "Buy screws", "Paint them"]);

		await press("2Buy screws");
		await browser.click(`[data-your-move-work="b"] button`);
		await browser.wait(`document.querySelector('[data-your-move-details="b"]') !== null`);
		await more("b", "Edit");
		await browser.click(`[data-your-move-edit="b"] input`);
		await browser.call("Input.insertText", { text: " twice" });
		await enter();
		await titles(["Saw the boards", "Buy screws", "Paint them twice"]);
		await more("b", "Move to On hold");
		await titles(["Saw the boards", "Buy screws"]);
		const gone = `document.querySelector('[data-your-move-gone="b"]')`;
		await browser.wait(`${gone}?.textContent === "Paint them twice is on hold now, further downTake back"`);
		await press("Take back");
		await titles(["Saw the boards", "Buy screws", "Paint them twice"]);
		await browser.click(`[data-your-move-work="b"] button`);
		await more("b", "Edit");
		await browser.click(`[data-your-move-edit="b"] textarea`);
		await browser.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape" });
		await browser.wait(`document.querySelector('[data-your-move-edit="b"]') === null`);
		await more("b", "Move to On hold");
		await titles(["Saw the boards", "Buy screws"]);

		await withWork(world, { place: at.place, list }, async (plan, ctx) => {
			assert.deepEqual(
				(await plan.look({}, ctx)).map(({ title, note, now }) => [title, note, now]),
				[
					["Saw the boards", "", "nobody is on it"],
					["Buy screws", "", "nobody is on it"],
					["Paint them twice", "Green.", "parked"],
				],
			);
		});
	});
});

describe("an agent opening the list for the person", () => {
	it("GIVEN a question in another thread of a workspace that hides what comes from above WHEN a thread's agent opens Your move by its id THEN the tab shows the question until it is answered", async () => {
		const at = await workshop(world, [], [asking("Ship it?"), "I asked."], [OPENS_YOUR_MOVE, "It is in its tab."]);
		await hideFromAbove(world, at.place);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "I asked.");
		await openChat(at.open);

		await say(world, at.open, "Open your move", "It is in its tab.");

		await summary("1 needs you");
		await answerQuestionOf(world, at.done, "Yes");
		await summary("Nothing needs you");
	});

	it("GIVEN no threads' questions and nothing finished WHEN it is opened at the workspace itself THEN it says that nothing needs them", async () => {
		const at = await workshop(world, []);
		const list = await addYourMove(world, at.place);
		await settleAll(world, [at.done, at.open]);

		await page.open(`/at/w/${at.place}/t/${list}`);

		await summary("Nothing needs you");
	});

	it("GIVEN a workspace WHEN its owner looks under + New THEN Your move is offered there until it has one, never in a chat, and a second is refused in both", async () => {
		const at = await workshop(world, []);
		assert.deepEqual([await offersYourMove(world, at.place), await offersYourMove(world, at.done)], [true, false]);

		await addYourMove(world, at.place);

		assert.deepEqual([await offersYourMove(world, at.place), await offersYourMove(world, at.done)], [false, false]);
		await assert.rejects(addYourMove(world, at.place));
		await assert.rejects(addYourMove(world, at.done));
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
	`[...(document.querySelectorAll('${row(session)} :is(a, button) > span:nth-child(2) > span') ?? [])].map((e) => e.textContent).join("|")`;
const text = (selector: string) =>
	browser.evaluate<string>(
		`[...document.querySelectorAll('${selector} :is(a, button) > span:nth-child(2) > span')].map((e) => e.textContent).join("|")`,
	);

const workRow = (id: string) => `document.querySelector('[data-your-move-work="${id}"]')`;

/** Waits until the open work stands in this order. */
async function titles(wanted: readonly string[]): Promise<void> {
	const shown = `[...document.querySelectorAll('[data-your-move-part="going"] [data-your-move-work] button > span:nth-child(2) > span:first-child')].map((e) => e.textContent)`;
	await browser.wait(`JSON.stringify(${shown}) === ${JSON.stringify(JSON.stringify(wanted))}`);
}

/** Unfolds a part. Not with the mouse: the rows above change as the answers come in, and it moves from under it. */
async function pressFold(part: string): Promise<void> {
	const fold = `document.querySelector("[data-your-move-fold='${part}']")`;
	await browser.wait(`${fold} !== null`);
	await browser.evaluate(`${fold}.click()`);
}

/** Presses the list's button that says `words`. */
/** Chooses `words` behind the dots of the open row of `work`. */
async function more(work: string, words: string): Promise<void> {
	await browser.click(`[data-your-move-details="${work}"] [data-your-move-more]`);
	const item = `[...document.querySelectorAll('[role="menuitem"]')].find((e) => e.textContent === ${JSON.stringify(words)})`;
	await browser.wait(`${item} !== undefined`);
	await browser.evaluate(`${item}.click()`);
}

async function press(words: string): Promise<void> {
	const button = `[...document.querySelectorAll("[data-your-move] button")].find((e) => e.textContent === ${JSON.stringify(words)})`;
	await browser.wait(`${button} !== undefined`);
	await browser.evaluate(`${button}.click()`);
}

async function enter(): Promise<void> {
	for (const type of ["keyDown", "keyUp"])
		await browser.call("Input.dispatchKeyEvent", {
			type,
			key: "Enter",
			code: "Enter",
			windowsVirtualKeyCode: 13,
			text: "\r",
		});
}

async function openChat(session: SessionId): Promise<void> {
	await page.open(`/at/w/${session}?app=pi.coding.app`);
}

async function number(count: number): Promise<void> {
	await browser.wait(`document.querySelector("${CHIP}")?.dataset.yourMoveChip === "${count}"`);
}

async function summary(words: string): Promise<void> {
	await browser.wait(`document.querySelector("[data-your-move-summary]")?.textContent === ${JSON.stringify(words)}`);
}

/** What stands before the name in `session`'s row. */
function mark(session: SessionId): Promise<string> {
	return browser.evaluate(`document.querySelector('${row(session)} [data-your-move-mark]').textContent`);
}
