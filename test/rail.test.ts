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
	askingForLater,
	plainWorkspace,
	pluginFolders,
	removeWorkspaces,
	SAYS_READY,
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
	await removeWorkspaces(world);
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

	it('GIVEN a chat whose question waits for a print WHEN the sidebar shows THEN it has no "!" until its agent says that it is ready', async () => {
		const answers = [askingForLater("Does it fit?"), "I asked.", SAYS_READY, "It is printed."];
		const at = await workshop(world, [], answers, [asking("Ship it?"), "I asked too."]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "I asked.");
		await say(world, at.open, "Do it", "I asked too.");
		await openChat(at.coordinator);
		await calls(at.open);
		assert.equal(await browser.evaluate(CALLS(at.done)), false);

		await say(world, at.done, "Is it printed?", "It is printed.");

		await calls(at.done);
	});

	it('GIVEN a chat that asks WHEN its "!" is pointed at and pressed THEN it stays, and the chat opens', async () => {
		const at = await workshop(world, [], [asking("Ship it?"), "I asked."]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "I asked.");
		await openChat(at.coordinator);
		await calls(at.done);
		await atRest(rowOf(at.done));
		const sign = await browser.box(`div:has(> [data-coding-row="${at.done}"]) [data-coding-status]`);
		const [x, y] = [sign.x + sign.width / 2, sign.y + sign.height / 2];

		await browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
		await browser.wait(`${rowOf(at.done)}.parentElement.matches(":hover")`);
		assert.equal(await browser.evaluate(`getComputedStyle(${signOf(at.done)}).opacity`), "1");
		for (const type of ["mousePressed", "mouseReleased"])
			await browser.call("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });

		await browser.wait(`location.pathname.includes("/${at.done}")`);
	});

	it('GIVEN a chat whose run failed WHEN the sidebar shows THEN a red "!" stands in the place of Roam\'s sign, its droid stays, and there is a "!" on the workspace too when it is folded', async () => {
		const at = await workshop(world, [], "fails");
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "no_model");
		await openChat(at.coordinator);
		const colourOf = (element: string, part: string) =>
			`getComputedStyle(${element}, "${part}").backgroundImage.match(/rgb[^)]*\\)|oklch[^)]*\\)|color[^)]*\\)/)?.[0]`;
		const red = await browser.evaluate<string>(
			`(() => { const probe = document.createElement("i"); probe.style.color = "var(--semantic-color-text-negative)"; document.body.append(probe); const { color } = getComputedStyle(probe); probe.remove(); return color; })()`,
		);

		await calls(at.done);
		assert.equal(await browser.evaluate(colourOf(signOf(at.done), "::after")), red);
		assert.equal(await browser.evaluate(ROAMS_SIGN(at.done)), false);
		assert.equal(await browser.evaluate(HAS_KIDS(at.place)), true);

		await pressFold(at.place);

		await browser.wait(FOLDED_CALLS(at.place));
		const cell = `${rowOf(at.place)}.parentElement.querySelector("span:has(> span > [data-coding-more])")`;
		assert.equal(await browser.evaluate(colourOf(cell, "::after")), red);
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
		await pressFold(at.place);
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
		await browser.wait(`${middle(signOf(at.coordinator))} === ${middle(`${rowOf(at.place)}.parentElement`)}`);

		await pressFold(at.place);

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

		await browser.wait(`${KIDS(at.place)} === 2`);
		// Awake, since something in it works.
		assert.equal(await browser.evaluate(IS_ASLEEP(at.place)), false);

		await pressFold(at.place);

		await browser.wait(`${KIDS(at.place)} === 0`);
	});

	it("GIVEN a thread at work WHEN the person changes between a light and a dark page THEN its workspace's droid has the dots for that page", async () => {
		const at = await workshop(world, [], [callAnswer("bash", { command: "sleep 60" })]);
		await addYourMove(world, at.place);
		await startWork(world, at.done, "Do it");
		await openChat(at.open);
		await browser.wait(`${KIDS(at.place)} === 1`);
		const filmOn = (page: "light" | "dark" | "the device's") =>
			browser.evaluate(`(() => {
				const root = document.documentElement;
				const { colorScheme } = root.dataset;
				${page === "the device's" ? "delete root.dataset.colorScheme" : `root.dataset.colorScheme = "${page}"`};
				const film = getComputedStyle(${rowOf(at.place)}.parentElement, "::before").backgroundImage;
				if (colorScheme === undefined) delete root.dataset.colorScheme;
				else root.dataset.colorScheme = colorScheme;
				return film;
			})()`);

		const [light, dark] = [await filmOn("light"), await filmOn("dark")];
		assert.match(String(light), /^url\("data:image\/png/);
		assert.match(String(dark), /^url\("data:image\/png/);
		assert.notEqual(light, dark);
		for (const [scheme, film] of [
			["light", light],
			["dark", dark],
		] as const) {
			await browser.colorScheme(scheme);
			assert.equal(await filmOn("the device's"), film, scheme);
		}
		await browser.colorScheme("light");
	});

	it("GIVEN nothing at work WHEN a thread asks THEN it has a child there while its creature sleeps on, as long as it asks", async () => {
		const at = await workshop(world, [], [askingForLater("Does it fit?"), "I asked.", SAYS_READY, "It is printed."]);
		await addYourMove(world, at.place);
		await openChat(at.coordinator);
		await browser.wait(IS_ASLEEP(at.place));
		// Until it is printed, nobody is asked for anything.
		await say(world, at.done, "Do it", "I asked.");
		await browser.wait(IS_ASLEEP(at.place));
		assert.equal(await browser.evaluate(KIDS(at.place)), 0);

		await say(world, at.done, "Is it printed?", "It is printed.");

		await calls(at.done);
		assert.equal(await browser.evaluate(KIDS(at.place)), 1);
		await browser.wait(IS_ASLEEP(at.place));
	});

	it("GIVEN a main chat that asks WHEN the workspace is open THEN it has no child: the creature is its own", async () => {
		const at = await workshop(world, [asking("Which first?"), "I asked."]);
		await addYourMove(world, at.place);
		await say(world, at.coordinator, "Begin", "I asked.");

		await openChat(at.open);

		await calls(at.coordinator);
		assert.equal(await browser.evaluate(KIDS(at.place)), 0);
	});

	it("GIVEN threads at work WHEN the workspace is open THEN all names down to its own are the same step apart, and its sign is in the middle of its row", async () => {
		const at = await workshop(world, [], [callAnswer("bash", { command: "sleep 60" })]);
		await addYourMove(world, at.place);
		const plain = await plainWorkspace(world, "A plain one");
		await startWork(world, at.done, "Do it");
		await openChat(at.open);
		await browser.wait(`${HEIGHT(at.place)} > ${HEIGHT(plain)}`);

		const middle = (element: string) =>
			`(() => { const { top, height } = ${element}.getBoundingClientRect(); return top + height / 2; })()`;
		const nameOf = (id: string) => `${rowOf(id)}.querySelector("[data-coding-row-name]")`;
		const steps = await browser.evaluate<readonly number[]>(
			`(() => { const rows = [...document.querySelectorAll("[data-coding-places] [data-coding-row-name]")].filter((name) => getComputedStyle(name).visibility === "visible").map((name) => { const { top, height } = name.getBoundingClientRect(); return top + height / 2; }); const own = rows.indexOf(${middle(nameOf(at.place))}); return rows.slice(0, own + 1).map((at, n, all) => at - all[n - 1]).slice(1); })()`,
		);
		assert.ok(steps.length > 0 && steps.every((step) => Math.abs(step - steps[0]!) <= 1), JSON.stringify(steps));
		assert.equal(await browser.evaluate(`${HEIGHT(at.place)} === ${HEIGHT(at.coordinator)}`), true);
		const signCell = `${signOf(at.coordinator)}.parentElement`;
		const off = await browser.evaluate<number>(
			`Math.abs(${middle(signCell)} - ${middle(`${rowOf(at.place)}.parentElement`)})`,
		);
		assert.ok(off <= 1, `${off}`);
	});

	it("GIVEN nothing at work in a workspace WHEN a thread begins THEN its creature wakes up", async () => {
		const at = await workshop(world, [], [callAnswer("bash", { command: "sleep 60" })]);
		await addYourMove(world, at.place);
		await openChat(at.open);
		await browser.wait(IS_ASLEEP(at.place));

		await startWork(world, at.done, "Do it");

		await browser.wait(`!${IS_ASLEEP(at.place)}`);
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

	it('GIVEN two chats that wait, in a folded workspace WHEN its "!" is pressed THEN the one that waited longest opens, at its question', async () => {
		const at = await workshop(world, [], [asking("Old?"), "I asked."], [asking("New?"), "I asked."]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "I asked.");
		await say(world, at.open, "Do it", "I asked.");
		await openChat(at.coordinator);
		await browser.wait(HAS_CREATURE(at.place));
		await pressFold(at.place);
		await browser.wait(FOLDED_CALLS(at.place));

		await pressSign(at.place);

		await browser.wait(`location.href.includes("/${at.done}") && /entry|#/.test(location.href)`);
		await browser.wait(`document.body.innerText.includes("Old?")`);
	});

	it("GIVEN a folded workspace with a main chat WHEN pressed with Ctrl THEN another tab is asked for, with the main chat and not Coordinator's overview", async () => {
		const at = await workshop(world, []);
		await addYourMove(world, at.place);
		await openChat(at.open);
		await browser.wait(`getComputedStyle(${rowOf(at.coordinator)}).visibility === "hidden"`);
		await browser.evaluate(`void (window.open = (to) => { window.askedFor = String(to); return null; })`);

		await browser.evaluate(
			`void ${rowOf(at.place)}.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true, clientX: 60 }))`,
		);

		assert.equal(await browser.evaluate(`window.askedFor?.includes("/${at.coordinator}")`), true);
		assert.equal(await browser.evaluate(`location.pathname.includes("/${at.open}")`), true);
	});

	it("GIVEN a question in a folded workspace WHEN the row's menu is opened by keyboard THEN it leads to what waits, and to Coordinator's overview", async () => {
		const at = await workshop(world, [], [asking("Ship it?"), "I asked."]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "I asked.");
		await openChat(at.open);
		await browser.wait(HAS_CREATURE(at.place));
		// The page knows the main chat by now: a menu that is open doesn't get more items.
		await browser.wait(`getComputedStyle(${rowOf(at.coordinator)}).visibility === "hidden"`);
		await pressFold(at.place);
		await browser.wait(FOLDED_CALLS(at.place));
		const item = (name: string) => `document.querySelector('[data-coding-action="j10t.your-move.${name}"]')`;

		await browser.evaluate(`${rowOf(at.place)}.focus()`);
		await press("ContextMenu", 93);
		await browser.wait(`${item("open-waiting")} !== null && ${item("open-overview")} !== null`);
		await browser.evaluate(`${item("open-waiting")}.focus()`);
		await press("Enter", 13, "\r");

		await browser.wait(`location.pathname.includes("/${at.done}")`);
	});

	it("GIVEN a workspace without a main chat WHEN its name is pressed THEN Roam opens it, as it does", async () => {
		const at = await workshop(world, []);
		const plain = await plainWorkspace(world, "Plain");
		await openChat(at.open);
		await browser.wait(HAS_CREATURE(plain));

		await browser.click(`[data-coding-row="${plain}"]`);

		await browser.wait(`location.pathname.includes("/${plain}")`);
	});

	it('GIVEN a question in it WHEN the workspace is folded THEN its row has the "!", and open it doesn\'t', async () => {
		const at = await workshop(world, [], [asking("Ship it?"), "I asked."]);
		await addYourMove(world, at.place);
		await say(world, at.done, "Do it", "I asked.");
		await openChat(at.coordinator);
		await calls(at.done);
		assert.equal(await browser.evaluate(FOLDED_CALLS(at.place)), false);

		await pressFold(at.place);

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
	// It slides in: a press on the way would land beside what it is for.
	await browser.wait(
		`(() => { const { left } = document.querySelector("[data-coding-rail]").getBoundingClientRect(); const rests = left === window.railWasAt; window.railWasAt = left; return rests && left >= 0; })()`,
	);
	const inside = `[...document.querySelectorAll("[data-coding-rail] [data-coding-row]")].every((row) => row.parentElement.getBoundingClientRect().right <= innerWidth)`;
	assert.equal(await browser.evaluate(inside), true);
	assert.equal(await browser.evaluate("document.documentElement.scrollWidth"), PHONE.width);

	await pressFold(at.place);

	await browser.wait(IS_MARK(`${rowOf(at.place)}?.parentElement.lastElementChild`, "::before"));

	await pressSign(at.place);

	await browser.wait(`location.pathname.includes("/${at.done}")`);
	await browser.wait(`!(${rowOf(at.place)}?.checkVisibility() ?? false)`);
});

const rowOf = (id: string) => `document.querySelector('[data-coding-row="${id}"]')`;
const signOf = (id: string) => `${rowOf(id)}?.parentElement.querySelector("[data-coding-status]")`;
const HEIGHT = (id: string) => `${rowOf(id)}.parentElement.getBoundingClientRect().height`;
const HAS_CREATURE = (id: string) =>
	`getComputedStyle(${rowOf(id)}?.parentElement ?? document.body, "::before").backgroundImage.startsWith('url("data:image/')`;
/** How many children its creature has: each is 8 squares of 2 pixels, with 2 between it and the next. */
const KIDS = (id: string) =>
	`(() => { const { backgroundImage, backgroundSize } = getComputedStyle(${rowOf(id)}.parentElement, "::after"); return backgroundImage === "none" ? 0 : Math.round((parseFloat(backgroundSize) / 2 + 2) / 10); })()`;
const HAS_KIDS = (id: string) => `getComputedStyle(${rowOf(id)}.parentElement, "::after").backgroundImage !== "none"`;
/** Its creature is there and faint. */
const IS_ASLEEP = (id: string) =>
	`decodeURIComponent(getComputedStyle(${rowOf(id)}?.parentElement ?? document.body, "::before").backgroundImage).includes('opacity=".5"')`;
const IS_MARK = (element: string, part: string) =>
	`getComputedStyle(${element} ?? document.body, "${part}").backgroundImage.startsWith("linear-gradient")`;
const CALLS = (id: string) => IS_MARK(signOf(id), "::after");
const FOLDED_CALLS = (id: string) =>
	IS_MARK(`${rowOf(id)}?.parentElement.querySelector("span:has(> span > [data-coding-more])")`, "::after");
/** Whether Roam's own sign, or the time in its place, can be seen in the row of chat `id`. */
const ROAMS_SIGN = (id: string) =>
	`[...${signOf(id)}.parentElement.querySelectorAll("[data-session-mark], [data-coding-status] + *")].some((sign) => sign.getBoundingClientRect().width > 2)`;

/** Brings `element` in sight and waits until it stands still: the other cases' workspaces above it change, and move it. */
async function atRest(element: string): Promise<void> {
	await browser.wait(`(() => {
		const found = ${element};
		if (!found) return false;
		found.scrollIntoView({ block: "nearest" });
		const { top } = found.getBoundingClientRect();
		const now = performance.now();
		if (window.stoodAt?.top !== top) window.stoodAt = { top, since: now };
		return now - window.stoodAt.since > 300;
	})()`);
}

/** Folds or unfolds `place`. Not with the mouse: the other cases' workspaces above it change, and it moves from under it. */
async function pressFold(place: string): Promise<void> {
	const arrow = `document.querySelector('[data-coding-fold="${place}"]')`;
	await browser.wait(`${arrow} !== null`);
	await browser.evaluate(`${arrow}.click()`);
}

/** Presses the sign at the end of the folded row of `place`, where it is seen. */
async function pressSign(place: string): Promise<void> {
	await atRest(rowOf(place));
	// On a phone it stands before the cell of the ⋯, on a desktop in it.
	const { x, y } = await browser.evaluate<{ x: number; y: number }>(
		`(() => { const end = ${rowOf(place)}.parentElement.lastElementChild; const { left, right, top, height } = end.getBoundingClientRect(); const isInCell = end.querySelector(":scope > span > span > [data-coding-more]") !== null; return { x: isInCell ? right - 10 : left + 10, y: top + height / 2 }; })()`,
	);
	await browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
	for (const type of ["mousePressed", "mouseReleased"])
		await browser.call("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
}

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
