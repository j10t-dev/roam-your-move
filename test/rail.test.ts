// What we add to Roam's own sidebar, as its owner meets it: a full page, since it stands on Roam's rows by rules alone. Run it after an update of Roam: should its rows change, this says so.

import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { after, afterEach, before, describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import {
	type Browser,
	DESKTOP,
	type OpenedPage,
	openPage,
	owner,
	PHONE,
	TEST_MODEL_PROVIDER,
} from "@earendil-works/pi-roam/v1/testing";
import { addYourMove, asking, pluginFolders, say, settleAll, type World, workshop } from "./world.ts";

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
	it("GIVEN a main chat that wasn't active last WHEN the sidebar shows THEN it stands first, with the creature, and the workspace has it only folded", async () => {
		const at = await workshop(world, [], ["Done."]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "Done.");
		await openChat(at.open);

		await browser.wait(HAS_CREATURE(at.coordinator));
		const top = (id: string) => `${rowOf(id)}.getBoundingClientRect().top`;
		assert.equal(await browser.evaluate(`${top(at.coordinator)} < Math.min(${top(at.done)}, ${top(at.open)})`), true);
		assert.equal(await browser.evaluate(HAS_CREATURE(at.place)), false);
		assert.equal(await browser.evaluate(`${HEIGHT(at.coordinator)} > ${HEIGHT(at.done)}`), true);
		assert.equal(await browser.evaluate(`${rowOf(at.coordinator)}.textContent`), "Coordinator");

		await browser.click(`[data-coding-fold="${at.place}"]`);

		await browser.wait(HAS_CREATURE(at.place));
	});

	it("GIVEN the main chat WHEN the keyboard goes through the sidebar THEN it is met, and Enter opens it", async () => {
		const at = await workshop(world, []);
		await addYourMove(world, at.place);
		await openChat(at.open);
		await browser.wait(HAS_CREATURE(at.coordinator));
		await browser.evaluate(`document.querySelector('[data-coding-fold="${at.place}"]').focus()`);
		const isMet = `document.activeElement === ${rowOf(at.coordinator)}`;

		for (let presses = 0; presses < 20 && !(await browser.evaluate(isMet)); presses++) await press("Tab", 9);
		assert.equal(await browser.evaluate(isMet), true);
		await press("Enter", 13, "\r");

		await browser.wait(`location.pathname.includes("/${at.coordinator}")`);
	});

	it("GIVEN the main chat WHEN it is renamed in the sidebar THEN the box stands beside the creature, in the same row", async () => {
		const at = await workshop(world, []);
		await addYourMove(world, at.place);
		await openChat(at.coordinator);
		await browser.wait(HAS_CREATURE(at.coordinator));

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

	it("GIVEN a settled thread WHEN Settled is unfolded THEN it is only there, and the main chat is still first", async () => {
		const at = await workshop(world, []);
		await addYourMove(world, at.place);
		await settleAll(world, [at.done]);
		await openChat(at.coordinator);
		await browser.wait(HAS_CREATURE(at.coordinator));
		await browser.wait(`document.querySelector("[data-settled-fold]")?.textContent.includes("1")`);

		await browser.click("[data-settled-fold]");

		await browser.wait(`document.querySelector('[data-settled] [data-coding-row="${at.done}"]') !== null`);
		const inTree = `[...document.querySelectorAll('[data-coding-places] [data-coding-row="${at.done}"]')].some((row) => row.checkVisibility())`;
		assert.equal(await browser.evaluate(inTree), false);
		assert.equal(
			await browser.evaluate(
				`${rowOf(at.coordinator)}.getBoundingClientRect().top < ${rowOf(at.open)}.getBoundingClientRect().top`,
			),
			true,
		);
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

	it("GIVEN a workspace without Your move WHEN a chat there asks THEN its main chat has the creature, and the other Roam's own row", async () => {
		const at = await workshop(world, [], [asking("Ship it?"), "I asked."]);
		await say(world, at.done, "Do it", "I asked.");

		await openChat(at.done);

		await browser.wait(HAS_CREATURE(at.coordinator));
		await browser.wait(`document.body.innerText.includes("Ship it?")`);
		assert.equal(await browser.evaluate(CALLS(at.done)), false);
	});
});

it('GIVEN a phone WHEN the drawer opens THEN the chat that asks has its "!", the folded workspace too, and nothing is wider than the screen', async () => {
	await browser.size(PHONE);
	const at = await workshop(world, [], [asking("Ship it?"), "I asked."]);
	await addYourMove(world, at.place);
	await say(world, at.done, "Do it", "I asked.");
	await openChat(at.coordinator);

	await browser.click("[data-coding-rail-open]");

	await calls(at.done);
	const inside = `[...document.querySelectorAll("[data-coding-rail] [data-coding-row]")].every((row) => row.parentElement.getBoundingClientRect().right <= innerWidth)`;
	assert.equal(await browser.evaluate(inside), true);
	assert.equal(await browser.evaluate("document.documentElement.scrollWidth"), PHONE.width);

	await browser.click(`[data-coding-fold="${at.place}"]`);

	await browser.wait(IS_MARK(`${rowOf(at.place)}?.parentElement.lastElementChild`, "::before"));
});

const rowOf = (id: string) => `document.querySelector('[data-coding-row="${id}"]')`;
const signOf = (id: string) => `${rowOf(id)}?.parentElement.querySelector("[data-coding-status]")`;
const HEIGHT = (id: string) => `${rowOf(id)}.parentElement.getBoundingClientRect().height`;
/** Whether anything before the name of row `id` is a creature. */
const HAS_CREATURE = (id: string) =>
	`[${rowOf(id)}?.parentElement ?? document.body, ...(${rowOf(id)}?.parentElement.querySelectorAll(":scope > :first-child, :scope > [data-coding-fold] > span") ?? [])].some((part) => getComputedStyle(part, "::before").backgroundImage.startsWith('url("data:image/svg'))`;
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
