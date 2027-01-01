// What we add to Roam's own sidebar, as its owner meets it: a full page, since it stands on Roam's rows by rules alone. Run it after an update of Roam: should its rows change, this says so.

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
import {
	addYourMove,
	asking,
	pluginFolders,
	say,
	settleAll,
	startWork,
	threadsIn,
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
	const errors = browser.errors.splice(0).filter((error) => !/warning: pi-roam: .* but never uses it/.test(error));
	assert.deepEqual(errors, []);
});

describe("a chat's row in the sidebar", () => {
	it('GIVEN a chat that asks WHEN the sidebar shows THEN a "!" stands in the place of Roam\'s own sign, its row is as high as the others, and still opens it', async () => {
		const at = await workshop(world, [], [asking("Ship it?"), "I asked."]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "I asked.");
		await openChat(at.coordinator);

		await calls(at.done);
		assert.equal(await browser.evaluate(ROAMS_SIGN(at.done)), false);
		assert.equal(await browser.evaluate(HEIGHT(at.done)), await browser.evaluate(HEIGHT(at.open)));
		assert.equal(await browser.evaluate(HAS_CREATURE(at.done)), false);

		await browser.click(`[data-coding-row="${at.done}"]`);

		await browser.wait(`location.pathname.includes("/${at.done}")`);
	});

	it('GIVEN a chat that asks WHEN its "!" is pointed at and pressed THEN it stays, and the chat opens', async () => {
		const at = await workshop(world, [], [asking("Ship it?"), "I asked."]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "I asked.");
		await openChat(at.coordinator);
		await calls(at.done);
		const sign = await browser.box(`div:has(> [data-coding-row="${at.done}"]) [data-coding-status]`);
		const [x, y] = [sign.x + sign.width / 2, sign.y + sign.height / 2];

		await browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
		await browser.wait(`${rowOf(at.done)}.parentElement.matches(":hover")`);
		assert.equal(await browser.evaluate(`getComputedStyle(${signOf(at.done)}).opacity`), "1");
		for (const type of ["mousePressed", "mouseReleased"])
			await browser.call("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });

		await browser.wait(`location.pathname.includes("/${at.done}")`);
	});

	it("GIVEN a chat whose run failed WHEN the sidebar shows THEN it has Roam's own red sign and nothing of ours", async () => {
		const at = await workshop(world, [], "fails");
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "no_model");
		await openChat(at.coordinator);

		await browser.wait(`${signOf(at.done)}?.querySelector('[data-session-mark="failed"]') != null`);
		await browser.click(`[data-coding-fold="${at.place}"]`);
		await browser.wait(FOLDED_CALLS(at.place));
		await browser.click(`[data-coding-fold="${at.place}"]`);

		await browser.wait(`${signOf(at.done)}?.querySelector('[data-session-mark="failed"]') != null`);
		assert.equal(await browser.evaluate(CALLS(at.done)), false);
		assert.equal(await browser.evaluate(ROAMS_SIGN(at.done)), true);
	});
});

describe("a workspace's row in the sidebar", () => {
	it("GIVEN a main chat WHEN the workspace's row is pressed, open or folded THEN the main chat opens, and has no second row", async () => {
		const at = await workshop(world, []);
		await addYourMove(world, at.place);
		await openChat(at.open);
		await browser.wait(HAS_CREATURE(at.place));
		await browser.wait(`getComputedStyle(${rowOf(at.coordinator)}).visibility === "hidden"`);

		await browser.click(`[data-coding-row="${at.place}"]`);

		await browser.wait(`location.pathname.includes("/${at.coordinator}")`);
		// It lies under the workspace's row, which so has its highlight.
		const top = (id: string) => `${rowOf(id)}.parentElement.getBoundingClientRect().top`;
		assert.equal(await browser.evaluate(`${top(at.coordinator)} === ${top(at.place)}`), true);

		await openChat(at.open);
		await browser.wait(HAS_CREATURE(at.place));
		await browser.click(`[data-coding-fold="${at.place}"]`);
		await browser.wait(`${rowOf(at.open)} === null`);
		await browser.click(`[data-coding-row="${at.place}"]`);

		await browser.wait(`location.pathname.includes("/${at.coordinator}")`);
	});

	it("GIVEN a main chat WHEN the keyboard goes on from the workspace's row THEN Enter there opens it, and the chat isn't met again", async () => {
		const at = await workshop(world, []);
		await addYourMove(world, at.place);
		await openChat(at.open);
		await browser.wait(`getComputedStyle(${rowOf(at.coordinator)}).visibility === "hidden"`);
		await browser.evaluate(`${rowOf(at.place)}.focus()`);

		const met: string[] = [];
		for (let presses = 0; presses < 8; presses++) {
			await press("Tab", 9);
			met.push(await browser.evaluate<string>(`document.activeElement?.getAttribute("data-coding-row") ?? ""`));
		}
		assert.deepEqual([met.includes(at.open), met.includes(at.coordinator)], [true, false]);
		await browser.evaluate(`${rowOf(at.place)}.focus()`);
		await press("Enter", 13, "\r");

		await browser.wait(`location.pathname.includes("/${at.coordinator}")`);
	});

	it('GIVEN a main chat that asks WHEN the workspace is open and then folded THEN its row has the "!" both ways', async () => {
		const at = await workshop(world, [asking("Which first?"), "I asked."]);
		await addYourMove(world, at.place);
		await say(world, at.coordinator, "Begin", "I asked.");
		await openChat(at.open);

		await calls(at.coordinator);
		const middle = (element: string) =>
			`(() => { const { top, height } = ${element}.getBoundingClientRect(); return Math.round(top + height / 2); })()`;
		assert.equal(
			await browser.evaluate(middle(signOf(at.coordinator))),
			await browser.evaluate(middle(`${rowOf(at.place)}.parentElement`)),
		);

		await browser.click(`[data-coding-fold="${at.place}"]`);

		await browser.wait(FOLDED_CALLS(at.place));
	});

	it("GIVEN threads at work WHEN the workspace is open THEN its creature has a child for each, and folded none", async () => {
		const at = await workshop(world, []);
		await addYourMove(world, at.place);
		const busy = { answers: [callAnswer("bash", { command: "sleep 60" })] };
		const threads = await threadsIn(world, at.place, [
			{ name: "First", ...busy },
			{ name: "Second", ...busy },
		]);
		for (const thread of threads) await startWork(world, thread, "Do it");
		await openChat(at.open);

		const kids = `(decodeURIComponent(getComputedStyle(${rowOf(at.place)}.parentElement, "::after").backgroundImage).match(/class="kid"/g) ?? []).length`;
		await browser.wait(`${kids} === 2`);

		await browser.click(`[data-coding-fold="${at.place}"]`);

		await browser.wait(`${kids} === 0`);
	});

	it("GIVEN a settled thread WHEN Settled is unfolded THEN it is only there", async () => {
		const at = await workshop(world, []);
		await addYourMove(world, at.place);
		await settleAll(world, [at.done]);
		await openChat(at.coordinator);
		await browser.wait(HAS_CREATURE(at.place));
		await browser.wait(`document.querySelector("[data-settled-fold]")?.textContent.includes("1")`);

		await browser.click("[data-settled-fold]");

		await browser.wait(`document.querySelector('[data-settled] [data-coding-row="${at.done}"]') !== null`);
		const inTree = `[...document.querySelectorAll('[data-coding-places] [data-coding-row="${at.done}"]')].some((row) => row.checkVisibility())`;
		assert.equal(await browser.evaluate(inTree), false);
	});

	it('GIVEN a question in it WHEN the workspace is folded THEN its row has the "!", and open it doesn\'t', async () => {
		const at = await workshop(world, [], [asking("Ship it?"), "I asked."]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "I asked.");
		await openChat(at.coordinator);
		await calls(at.done);
		assert.equal(await browser.evaluate(FOLDED_CALLS(at.place)), false);

		await browser.click(`[data-coding-fold="${at.place}"]`);

		await browser.wait(FOLDED_CALLS(at.place));
	});

	it("GIVEN a workspace without Your move WHEN a chat there asks THEN the workspace has its creature, and the chat Roam's own row", async () => {
		const at = await workshop(world, [], [asking("Ship it?"), "I asked."]);
		await say(world, at.done, "Do it", "I asked.");

		await openChat(at.done);

		await browser.wait(HAS_CREATURE(at.place));
		await browser.wait(`document.body.innerText.includes("Ship it?")`);
		assert.equal(await browser.evaluate(CALLS(at.done)), false);
	});
});

it('GIVEN a phone WHEN the drawer opens THEN the chat that asks has its "!", the folded workspace too, and nothing is wider than the screen', async () => {
	await browser.size(PHONE);
	const at = await workshop(world, [], [asking("Ship it?"), "I asked."]);
	await addYourMove(world, at.place);
	await say(world, at.done, "Do it", "I asked.");
	await openChat(at.open);

	await browser.click("[data-coding-rail-open]");

	await calls(at.done);
	const inside = `[...document.querySelectorAll("[data-coding-rail] [data-coding-row]")].every((row) => row.parentElement.getBoundingClientRect().right <= innerWidth)`;
	assert.equal(await browser.evaluate(inside), true);
	assert.equal(await browser.evaluate("document.documentElement.scrollWidth"), PHONE.width);

	await browser.click(`[data-coding-fold="${at.place}"]`);

	await browser.wait(IS_MARK(`${rowOf(at.place)}?.parentElement.lastElementChild`, "::before"));

	await browser.click(`[data-coding-row="${at.place}"]`);

	await browser.wait(`location.pathname.includes("/${at.coordinator}")`);
	await browser.wait(`!(${rowOf(at.place)}?.checkVisibility() ?? false)`);
});

const rowOf = (id: string) => `document.querySelector('[data-coding-row="${id}"]')`;
const signOf = (id: string) => `${rowOf(id)}?.parentElement.querySelector("[data-coding-status]")`;
const HEIGHT = (id: string) => `${rowOf(id)}.parentElement.getBoundingClientRect().height`;
const HAS_CREATURE = (id: string) =>
	`getComputedStyle(${rowOf(id)}?.parentElement ?? document.body, "::before").backgroundImage.startsWith('url("data:image/svg')`;
const IS_MARK = (element: string, part: string) =>
	`getComputedStyle(${element} ?? document.body, "${part}").backgroundImage.startsWith("linear-gradient")`;
const CALLS = (id: string) => IS_MARK(signOf(id), "::after");
const FOLDED_CALLS = (id: string) =>
	IS_MARK(`${rowOf(id)}?.parentElement.querySelector("span:has(> span > [data-coding-more])")`, "::after");
/** Whether Roam's own sign, or the time in its place, can be seen in the row of chat `id`. */
const ROAMS_SIGN = (id: string) =>
	`[...${signOf(id)}.parentElement.querySelectorAll("[data-session-mark], [data-coding-status] + *")].some((sign) => sign.getBoundingClientRect().width > 2)`;

/** Presses a key and lets it go. `text`: what it types. */
async function press(key: string, windowsVirtualKeyCode: number, text?: string): Promise<void> {
	const pressed = { key, code: key, windowsVirtualKeyCode };
	await browser.call("Input.dispatchKeyEvent", {
		...pressed,
		type: "keyDown",
		...(text === undefined ? {} : { text }),
	});
	await browser.call("Input.dispatchKeyEvent", { ...pressed, type: "keyUp" });
}

/** Waits until the row of chat `id` has our "!". */
async function calls(id: string): Promise<void> {
	await browser.wait(CALLS(id));
}

async function openChat(session: string): Promise<void> {
	await page.open(`/at/w/${session}?app=pi.coding.app`);
}
