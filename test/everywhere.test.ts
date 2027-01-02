// The one list over all workspaces, on a real page: its order, moving a row by hand, adding to one of them, its entry at
// the top of the sidebar, and who sees what.
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { after, afterEach, before, it } from "node:test";
import { BACKGROUND_CONTEXT as context, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
	type Browser,
	DESKTOP,
	type OpenedPage,
	openPage,
	owner,
	PHONE,
	person,
	TEST_MODEL_PROVIDER,
} from "@earendil-works/pi-roam/v1/testing";
import type { YourMoveId } from "../contract.ts";
import {
	addYourMove,
	answerQuestionOf,
	asking,
	askingWithSize,
	newSession,
	plainWorkspace,
	pluginFolders,
	questionOf,
	removeWorkspaces,
	say,
	snoozeFor,
	threadsIn,
	type Workshop,
	type World,
	withWork,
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
});
afterEach(async () => {
	await browser.leave();
	await removeWorkspaces(world);
	await browser.size(DESKTOP);
});
after(async () => {
	await page?.close(context);
	await Promise.all((folders ?? []).map((folder) => rm(folder, { recursive: true, force: true })));
});

type Two = {
	readonly at: Workshop;
	/** The list of "Workshop". */
	readonly first: YourMoveId;
	readonly printing: WorkspaceId;
	/** The list of "Printing". */
	readonly list: YourMoveId;
};

/** "Workshop", which asks "Which lid?" about its first work, and "Printing": two pieces of work each. */
async function twoWorkspaces(from: World): Promise<Two> {
	const at = await workshop(from, [], [asking("Which lid?"), "I asked."]);
	const printing = await plainWorkspace(from, "Printing");
	const first = await addYourMove(from, at.place);
	const list = await addYourMove(from, printing);
	await withWork(from, { place: at.place, list: first }, async (plan, ctx) => {
		await plan.change({ id: "asks", title: "Asks", chats: [at.done] }, ctx);
		await plan.change({ id: "shelf", title: "Shelf" }, ctx);
		await plan.change({ id: "sign", title: "Sign" }, ctx);
	});
	await withWork(from, { place: printing, list }, async (plan, ctx) => {
		await plan.change({ id: "ring", title: "Ring" }, ctx);
		await plan.change({ id: "splint", title: "Splint" }, ctx);
	});
	await say(from, at.done, "Do it", "I asked.");
	return { at, first, printing, list };
}

const HAS_IT = "The coordinator has it";
const TOP = "[data-your-move-top]";
const QUEUED = `[...document.querySelectorAll("[data-your-move-queued]")]`;
/** Waits until the queue reads `rows`, each as its number, name and workspace stand in it; who has it may stand there too. */
const queue = (...rows: readonly string[]) =>
	browser.wait(
		`${QUEUED}.map((row) => row.textContent.replace("${HAS_IT}", "")).join("|") === ${JSON.stringify(rows.join("|"))}`,
	);
/** Waits until the only row of the queue says that the coordinator has "Hook". */
const hookIsTaken = () => browser.wait(`${QUEUED}.map((row) => row.textContent).join("|") === "1Hook${HAS_IT}"`);
/** Where the middle of the row at `place` is. */
const middleOf = async (place: number) => {
	const { x, y, width, height } = await browser.box(`[data-your-move-queued]:nth-child(${place + 1})`);
	return { x: x + width / 2, y: y + height / 2 };
};
const AS_MADE = ["1ShelfWorkshop", "2RingPrinting", "3SignWorkshop", "4SplintPrinting"];

it("GIVEN two workspaces with work WHEN the entry at the top of the sidebar is pressed THEN the work of both takes turns in one list, which says whose each is, and no workspace has a list of its own", async () => {
	const { at } = await twoWorkspaces(world);
	await page.open(`/at/w/${at.coordinator}?app=pi.coding.app`);
	await browser.wait(`document.querySelector("${TOP}")?.textContent === "Your move! 1"`);
	await browser.wait(
		`[...document.querySelectorAll("[data-coding-thing]")].every((row) => !row.textContent.includes("Your move") || !row.checkVisibility())`,
	);

	await browser.click(TOP);

	await queue(...AS_MADE);
	await browser.wait(
		`document.querySelector('[data-your-move-part="yours"]')?.textContent === "!AsksWhich lid?Workshop"`,
	);
	await browser.wait(`document.querySelector("${TOP}").getAttribute("aria-current") === "page"`);
});

it("GIVEN the one list WHEN the person drags its last row to the top and adds work to the other workspace THEN both stay, and only the workspace it is from has the new order", async () => {
	const { at, printing, list } = await twoWorkspaces(world);
	await page.open(`/at/w/${at.coordinator}?app=pi.coding.app`);
	await browser.click(TOP);
	await queue(...AS_MADE);

	const first = await middleOf(0);
	await browser.drag("[data-your-move-queued]:nth-child(4)", first.x, first.y - 10);

	const moved = ["1SplintPrinting", "2ShelfWorkshop", "3RingPrinting", "4SignWorkshop"];
	await queue(...moved);
	assert.equal(await browser.evaluate(`document.querySelector("[data-your-move-details]") === null`), true);

	await browser.click("[data-your-move-add-to]");
	await browser.click(`[data-your-move-add-to-name="Printing"]`);
	await browser.click("[data-your-move-add]");
	await browser.call("Input.insertText", { text: "Hook" });
	await browser.call("Input.dispatchKeyEvent", {
		type: "keyDown",
		key: "Enter",
		code: "Enter",
		windowsVirtualKeyCode: 13,
	});
	await queue(...moved, "5HookPrinting");
	await browser.wait(
		`document.querySelector("[data-your-move-added]")?.textContent === "Added as 5, for PrintingShow"`,
	);
	await browser.click("[data-your-move-added] button");
	await browser.wait(
		`document.activeElement?.closest("[data-your-move-queued]")?.textContent.includes("Hook") === true`,
	);

	await page.open(`/at/w/${at.coordinator}?app=pi.coding.app`);
	await browser.click(TOP);
	await queue(...moved, "5HookPrinting");
	await withWork(world, { place: printing, list }, async (plan, ctx) => {
		assert.deepEqual(
			(await plan.look({}, ctx)).map(({ title }) => title),
			["Splint", "Ring", "Hook"],
		);
	});
});

it("GIVEN the one list on a phone WHEN a finger rests on a row and then drags it THEN the row moves, and a finger that moves at once moves none", async () => {
	await browser.size(PHONE);
	const { at } = await twoWorkspaces(world);
	await page.open(`/at/w/${at.coordinator}?app=pi.coding.app`);
	await browser.click("[data-your-move-chip]");
	await queue(...AS_MADE);
	const [first, second] = [await middleOf(0), await middleOf(1)];
	const touch = (type: string, ...touchPoints: readonly { readonly x: number; readonly y: number }[]) =>
		browser.call("Input.dispatchTouchEvent", { type, touchPoints });

	await browser.swipe(first.x, first.y, second.x, second.y + 10);
	await queue(...AS_MADE);

	await touch("touchStart", first);
	await browser.wait(`document.querySelector("[data-dragged]") !== null`);
	await touch("touchMove", { x: first.x, y: first.y + 20 });
	await touch("touchMove", { x: second.x, y: second.y + 10 });
	await touch("touchEnd");

	await queue("1RingPrinting", "2ShelfWorkshop", "3SignWorkshop", "4SplintPrinting");
});

it("GIVEN a person with a role in only one of two workspaces WHEN they open the list THEN nothing of the other is in it, nor in its number", async () => {
	let printing: WorkspaceId | undefined;
	const theirs = await openPage(
		{
			plugins: [...folders, TEST_MODEL_PROVIDER],
			viewport: DESKTOP,
			as: async (server, ctx) => {
				const made = await twoWorkspaces({ server, owner: await owner(server, ctx) });
				printing = made.printing;
				const { place } = made.at;
				await withWork(
					{ server, owner: await owner(server, ctx) },
					{ place: printing, list: made.list },
					(plan, ctx) => plan.change({ id: "ring", for: place }, ctx),
				);
				// Of a workspace where they may only open one chat, Roam gives them the name.
				return person(server, { name: "Ann", in: [made.printing, made.at.open] }, ctx);
			},
		},
		context,
	);
	try {
		await theirs.open(`/at/w/${printing}?app=pi.coding.app`);
		// Roam tells them nothing of what is above theirs: the list stands in their workspace.
		await theirs.browser.click("[data-coding-thing]");
		await theirs.browser.wait(`${QUEUED}.map((row) => row.textContent).join("|") === "1Ring|2Splint"`);
		const seen = await theirs.browser.evaluate(`document.body.innerText`);
		assert.doesNotMatch(String(seen), /Shelf|Asks|Which lid|1 needs/);
		const isNamed = `document.querySelector("[data-your-move]").textContent.includes("Workshop")`;
		assert.equal(await theirs.browser.evaluate(isNamed), false);
	} finally {
		await theirs.close(context);
	}
});

it("GIVEN work made for one other workspace, for its own and for all WHEN the list opens THEN only the first says whom it is for, above what waits for it, next up, in use and when it asks", async () => {
	const { at, first, printing, list } = await twoWorkspaces(world);
	await withWork(world, { place: at.place, list: first }, async (plan, ctx) => {
		await plan.change({ id: "asks", for: printing }, ctx);
		await plan.change({ id: "shelf", for: printing }, ctx);
		await plan.change({ id: "sign", waitsFor: "shelf" }, ctx);
		await plan.change({ id: "fusion", title: "Fusion", standing: "in-use", for: printing }, ctx);
		await plan.change({ id: "voice", title: "Voice", standing: "in-use" }, ctx);
	});
	await withWork(world, { place: printing, list }, (plan, ctx) => plan.change({ id: "ring", for: printing }, ctx));
	await page.open(`/at/w/${at.coordinator}?app=pi.coding.app`);

	await browser.click(TOP);

	await queue("1ShelfWorkshop↳For Printing↳Sign waits for this", "2RingPrinting", "3SignWorkshop", "4SplintPrinting");
	const part = (name: string) => `document.querySelector('[data-your-move-part="${name}"]')?.textContent`;
	await browser.wait(`${part("yours")} === "!AsksWhich lid?Workshop↳For Printing"`);
	await browser.wait(`${part("in-use")}?.endsWith("FusionWorkshop↳For PrintingVoiceWorkshop")`);

	await withWork(world, { place: at.place, list: first }, (plan, ctx) =>
		plan.change({ id: "fusion", for: null }, ctx),
	);
	await browser.wait(`${part("in-use")}?.endsWith("FusionWorkshopVoiceWorkshop")`);
});

it("GIVEN work for another workspace WHEN its chat fails, and the person snoozes that THEN it says whom it is for all the same", async () => {
	const at = await workshop(world, [], "fails");
	const list = await addYourMove(world, at.place);
	const printing = await plainWorkspace(world, "Printing");
	await withWork(world, { place: at.place, list }, (plan, ctx) =>
		plan.change({ id: "ring", title: "Ring", chats: [at.done], for: printing }, ctx),
	);
	await say(world, at.done, "Do it", "no_model");
	await page.open(`/at/w/${at.coordinator}?app=pi.coding.app`);

	await browser.click(TOP);

	const isSaidIn = (part: string) =>
		browser.wait(`document.querySelector('[data-your-move-part="${part}"]')?.textContent.endsWith("↳For Printing")`);
	await isSaidIn("yours");
	await snoozeFor(world, { place: at.place, list }, { kind: "work", id: "ring" }, 1);
	await isSaidIn("coming");
});

it("GIVEN three that ask, two of which say how much WHEN the list opens THEN those two have as many of three squares filled, and the third has none", async () => {
	const at = await workshop(world, []);
	const list = await addYourMove(world, at.place);
	const [lid, oven, hook] = await threadsIn(world, at.place, [
		{ name: "Lid", answers: [askingWithSize("Pick the lid", { id: "lid", size: 1 }), "I asked."] },
		{ name: "Oven", answers: [askingWithSize("Buy the oven", { id: "oven", size: 3 }), "I asked."] },
		{ name: "Hook", answers: [asking("Pick the hook"), "I asked."] },
	]);
	await withWork(world, { place: at.place, list }, async (plan, ctx) => {
		await plan.change({ id: "lid", title: "Lid", chats: [lid!] }, ctx);
		await plan.change({ id: "oven", title: "Oven", chats: [oven!] }, ctx);
		await plan.change({ id: "hook", title: "Hook", chats: [hook!] }, ctx);
	});
	for (const thread of [lid!, oven!, hook!]) await say(world, thread, "Do it", "I asked.");
	await page.open(`/at/w/${at.coordinator}?app=pi.coding.app`);

	await browser.click(TOP);

	const sizeIn = (row: string) =>
		`[...${row}.querySelectorAll("[data-your-move-size]")].map((size) => size.getAttribute("aria-label") + size.querySelectorAll("[data-filled]").length + "/" + size.children.length).join()`;
	const ROWS = `[...document.querySelectorAll('[data-your-move-part="yours"] [data-your-move-row]')]`;
	await browser.wait(
		`${ROWS}.map((row) => row.dataset.yourMoveWork + " " + ${sizeIn("row")}).join("|") === "lid Small1/3|oven Big3/3|hook "`,
	);
});

it("GIVEN a size WHEN it comes without the question it is of THEN it is refused, and says what is missing", async () => {
	const { at, first } = await twoWorkspaces(world);
	const question = await questionOf(world, at.done);

	await withWork(world, { place: at.place, list: first }, async (plan, ctx) => {
		await assert.rejects(plan.change({ id: "asks", title: "Better", size: 2 }, ctx), /give the question/);
		assert.equal((await plan.look({}, ctx))[0]?.title, "Asks");
		await plan.change({ id: "asks", question, size: 2 }, ctx);
	});
});

it("GIVEN a question with a size WHEN its work is removed THEN the question stands on without one", async () => {
	const { at, first } = await twoWorkspaces(world);
	const question = await questionOf(world, at.done);
	await withWork(world, { place: at.place, list: first }, (plan, ctx) =>
		plan.change({ id: "asks", question, size: 2 }, ctx),
	);
	await page.open(`/at/w/${at.coordinator}?app=pi.coding.app`);
	await browser.click(TOP);
	const SIZES = `document.querySelectorAll('[data-your-move-part="yours"] [data-your-move-size]').length`;
	await browser.wait(`${SIZES} === 1`);

	await withWork(world, { place: at.place, list: first }, (plan, ctx) => plan.remove({ id: "asks" }, ctx));

	await browser.wait(`${SIZES} === 0`);
	const row = `document.querySelector('[data-your-move-part="yours"]')?.textContent`;
	assert.match(String(await browser.evaluate(row)), /Which lid\?Workshop/);
});

it("GIVEN what is no workspace WHEN work is said to be for it THEN that is refused, and nothing of the work changes", async () => {
	const { at, printing, list } = await twoWorkspaces(world);

	await withWork(world, { place: printing, list }, async (plan, ctx) => {
		for (const wrong of ["3D printing" as WorkspaceId, "" as WorkspaceId, at.done])
			await assert.rejects(plan.change({ id: "ring", title: "Better ring", for: wrong }, ctx), /isn't a workspace/);
		assert.deepEqual(
			(await plan.look({}, ctx)).map(({ title }) => title),
			["Ring", "Splint"],
		);
	});
});

it("GIVEN work for another workspace WHEN it is removed and its name used again THEN the new work is for nobody in particular", async () => {
	const { at, printing, list } = await twoWorkspaces(world);

	await withWork(world, { place: printing, list }, async (plan, ctx) => {
		const ringIsFor = async () => (await plan.look({}, ctx)).find(({ id }) => id === "ring")?.for;
		await plan.change({ id: "ring", for: at.place }, ctx);
		assert.equal(await ringIsFor(), at.place);
		await plan.remove({ id: "ring" }, ctx);
		await plan.change({ id: "ring", title: "Another ring" }, ctx);
		assert.equal(await ringIsFor(), undefined);
	});
});

it("GIVEN a workspace with a coordinator WHEN the person adds work to its list THEN the coordinator is told at once, and the row says that it has it", async () => {
	const at = await workshop(world, ["I have taken it on."]);
	await addYourMove(world, at.place);
	await page.open(`/at/w/${at.coordinator}?app=pi.coding.app`);
	await browser.click("[data-your-move-chip]");
	await browser.click("[data-your-move-add]");
	await browser.call("Input.insertText", { text: "Hook" });
	await browser.call("Input.dispatchKeyEvent", {
		type: "keyDown",
		key: "Enter",
		code: "Enter",
		windowsVirtualKeyCode: 13,
	});

	await hookIsTaken();
	await browser.click('[role="tab"]');
	await browser.wait(`document.body.innerText.includes('The person added "Hook" to Your move')`);
	await browser.wait(`document.body.innerText.includes("I have taken it on.")`);
});

it("GIVEN work the person added WHEN they leave at once THEN the coordinator is told all the same, and the row says so when they are back", async () => {
	const at = await workshop(world, ["On it."]);
	const list = await addYourMove(world, at.place);
	await withWork(world, { place: at.place, list }, (plan, ctx) => plan.change({ id: "hook", title: "Hook" }, ctx));

	await page.open(`/at/w/${at.coordinator}?app=pi.coding.app`);
	await browser.click("[data-your-move-chip]");
	await hookIsTaken();
});

for (const { device, size } of [
	{ device: "at the desk", size: DESKTOP },
	{ device: "on a phone", size: PHONE },
])
	it(`GIVEN Coordinator's own view, which has no sidebar, ${device} WHEN the number in its title bar is pressed THEN the one list opens`, async () => {
		await browser.size(size);
		const { at } = await twoWorkspaces(world);
		await page.open(`/at/w/${at.place}`);
		await browser.wait(`document.body.innerText.includes("Add a goal")`);
		assert.equal(await browser.evaluate(`document.querySelector("${TOP}") === null`), true);
		await browser.wait(`document.querySelector("[data-your-move-chip]")?.textContent === "1 needs you"`);

		await browser.click("[data-your-move-chip]");

		await queue(...AS_MADE);
		assert.equal(await browser.evaluate(`document.querySelectorAll("[data-your-move-chip]").length`), 0);
	});

it("GIVEN Roam's start page on a phone WHEN it opens THEN the number is at the top there too, and leads to the one list", async () => {
	await browser.size(PHONE);
	await twoWorkspaces(world);
	await page.open("/?app=pi.coding.app");
	await browser.wait(`document.querySelector("[data-your-move-chip]")?.textContent === "1 needs you"`);

	await browser.click("[data-your-move-chip]");

	await queue(...AS_MADE);
});

it("GIVEN an open row WHEN another is pressed, and then one is dragged THEN only the last pressed is open, then none, and no row says its purpose twice", async () => {
	const at = await workshop(world, []);
	const list = await addYourMove(world, at.place);
	await withWork(world, { place: at.place, list }, async (plan, ctx) => {
		await plan.change({ id: "a", title: "Aa", note: "What a is for\n\nMore of a" }, ctx);
		await plan.change({ id: "b", title: "Bb", note: "What b is for" }, ctx);
		await plan.change({ id: "c", title: "Cc" }, ctx);
	});
	await page.open(`/at/w/${at.coordinator}?app=pi.coding.app`);
	await browser.click(TOP);
	const open = (...ids: readonly string[]) =>
		browser.wait(
			`[...document.querySelectorAll("[data-your-move-details]")].map((e) => e.dataset.yourMoveDetails).join() === "${ids.join()}"`,
		);
	await browser.click(`[data-your-move-work="a"] button`);
	await open("a");
	const text = String(await browser.evaluate(`document.querySelector("[data-your-move-details]").textContent`));
	assert.match(text, /^More of a/);

	await browser.click(`[data-your-move-work="b"] button`);
	await open("b");
	const said = `${QUEUED}.map((row) => row.textContent).join(" ").split("What b is for").length - 1`;
	assert.equal(await browser.evaluate(said), 1);

	const first = await browser.box(`[data-your-move-work="a"]`);
	await browser.drag(`[data-your-move-work="c"]`, first.x + 100, first.y);
	await open();
	await browser.wait(
		`${QUEUED}.map((row) => row.querySelector("[data-your-move-work]").dataset.yourMoveWork).join() === "c,a,b"`,
	);
	assert.equal(await browser.evaluate(`document.activeElement?.closest("[data-your-move-queued]") === null`), true);
});

it("GIVEN the box for adding WHEN it stands beside a chat THEN it adds to that chat's workspace, and on the list's own page to the one chosen last, also after a reload", async () => {
	const { at, printing } = await twoWorkspaces(world);
	const chat = await newSession(world, printing, "Slice it", null);
	const addsTo = (name: string) =>
		browser.wait(`document.querySelector("[data-your-move-add-to]")?.textContent.includes("to ${name}") === true`);
	await page.open(`/at/w/${chat}?app=pi.coding.app`);
	await browser.click("[data-your-move-chip]");
	await addsTo("Printing");
	await page.open(`/at/w/${at.coordinator}?app=pi.coding.app`);
	await browser.click("[data-your-move-chip]");
	await addsTo("Workshop");

	await browser.click("[data-your-move-add-to]");
	await browser.click(`[data-your-move-add-to-name="Printing"]`);
	await browser.click(TOP);
	await addsTo("Printing");
	await browser.evaluate("location.reload()");
	await browser.wait(`document.querySelector("${TOP}") !== null`);
	await addsTo("Printing");

	await page.open(`/at/w/${at.done}?app=pi.coding.app`);
	await browser.click("[data-your-move-chip]");
	await addsTo("Workshop");
});

it("GIVEN an order of the person's WHEN they answer a question and its work comes back THEN it stands below what they placed", async () => {
	const { at } = await twoWorkspaces(world);
	await page.open(`/at/w/${at.coordinator}?app=pi.coding.app`);
	await browser.click(TOP);
	await queue(...AS_MADE);
	const first = await middleOf(0);
	await browser.drag("[data-your-move-queued]:nth-child(4)", first.x, first.y - 10);
	await queue("1SplintPrinting", "2ShelfWorkshop", "3RingPrinting", "4SignWorkshop");

	await answerQuestionOf(world, at.done, "Yes");

	await browser.wait(`${QUEUED}.length === 5`);
	await browser.wait(`${QUEUED}[0].textContent.startsWith("1Splint")`);
	await browser.wait(`${QUEUED}[1].querySelector("[data-your-move-work]").dataset.yourMoveWork === "asks"`);
});
