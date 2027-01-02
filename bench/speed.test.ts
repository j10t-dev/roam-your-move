// How fast the list is with as much in it as j10t's Roam has: three workspaces, 101 pieces of work, 45 chats. Run with
// `node scripts/test.ts --test-timeout=300000 bench/speed.test.ts`; it prints the middle and the slowest of ten, in ms.
import { rm } from "node:fs/promises";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { DESKTOP, openPage, owner, TEST_MODEL_PROVIDER } from "@earendil-works/pi-roam/v1/testing";
import {
	addYourMove,
	asking,
	plainWorkspace,
	pluginFolders,
	say,
	threadsIn,
	type World,
	withWork,
	workshop,
} from "../test/world.ts";

const TIMES = 10;

it("speed", async () => {
	const folders = await pluginFolders();
	const page = await openPage({ plugins: [...folders, TEST_MODEL_PROVIDER], as: owner, viewport: DESKTOP }, context);
	const { browser } = page;
	try {
		const world: World = { server: page.server, owner: page.as };
		const at = await workshop(world, [], [asking("Which lid?"), "I asked."]);
		const chats = await threadsIn(
			world,
			at.place,
			Array.from({ length: 40 }, (_, n) => ({ name: `Chat ${n}`, answers: [] })),
		);
		const fill = async (place: WorkspaceId, name: string, works: number, done: number, inUse: number) => {
			const list = await addYourMove(world, place);
			await withWork(world, { place, list }, async (plan, ctx) => {
				for (let n = 0; n < works; n++) {
					const standing = n < done ? "done" : n < done + inUse ? "in-use" : "open";
					const own = place === at.place && chats[n] !== undefined ? { chats: [chats[n]] } : {};
					await plan.change(
						{
							id: `${name.toLowerCase()}-${n}`,
							title: `${name} ${n}`,
							note: "What it is for, in a few words",
							standing,
							...own,
						},
						ctx,
					);
				}
			});
			return list;
		};
		await fill(at.place, "Shop", 73, 48, 12);
		await fill(await plainWorkspace(world, "Printing"), "Print", 20, 8, 4);
		await fill(await plainWorkspace(world, "Mail"), "Mail", 8, 2, 2);
		await say(world, at.done, "Do it", "I asked.");

		// Each timed in the page itself: from the press until what it brings has been painted.
		const timed = (press: string, shown: string) =>
			browser.evaluate(
				`new Promise((done) => { const began = performance.now(); const look = () => (${shown}) ? requestAnimationFrame(() => setTimeout(() => done(performance.now() - began))) : requestAnimationFrame(look); (${press}); look(); })`,
			) as Promise<number>;
		const show = (what: string, all: readonly number[]) => {
			const sorted = [...all].sort((a, b) => a - b);
			console.log(
				`SPEED ${what}: ${sorted[Math.floor(sorted.length / 2)]!.toFixed(0)} ms, at most ${sorted.at(-1)!.toFixed(0)}`,
			);
		};
		const LIST = `document.querySelectorAll('[data-your-move-part="going"] [data-your-move-work]').length >= 10 && document.querySelector('[data-your-move-part="yours"]') !== null`;
		const chip = `document.querySelector("[data-your-move-chip]")`;
		const chat = `/at/w/${at.coordinator}?app=pi.coding.app`;

		const cold: number[] = [];
		const opens: number[] = [];
		for (let n = 0; n < TIMES; n++) {
			await page.open(chat);
			await browser.wait(`${chip}?.dataset.yourMoveChip === "1"`);
			cold.push((await browser.evaluate(`performance.now()`)) as number);
			opens.push(await timed(`${chip}.click()`, LIST));
			await browser.leave();
		}
		show("page loaded until the number stands", cold);
		show("press on the number until the list shows", opens);

		await page.open(chat);
		await browser.wait(`${chip}?.dataset.yourMoveChip === "1"`);
		await browser.click("[data-your-move-chip]");
		await browser.wait(LIST);
		const row = `document.querySelector('[data-your-move-part="going"] [data-your-move-work] button')`;
		const presses: number[] = [];
		const folds: number[] = [];
		const fold = `document.querySelector('[data-your-move-fold="done"]')`;
		for (let n = 0; n < TIMES; n++) {
			presses.push(await timed(`${row}.click()`, `document.querySelector("[data-your-move-details]") !== null`));
			await timed(`${row}.click()`, `document.querySelector("[data-your-move-details]") === null`);
			folds.push(
				await timed(
					`${fold}.click()`,
					`document.querySelectorAll('[data-your-move-part="done"] [data-your-move-work]').length >= 48`,
				),
			);
			await timed(
				`${fold}.click()`,
				`document.querySelector('[data-your-move-part="done"] [data-your-move-work]') === null`,
			);
		}
		show("press on a row until it is open", presses);
		show("press on Show until what is done shows", folds);
		const name = (n: number) =>
			`document.querySelectorAll('[data-your-move-part="going"] [data-your-move-work]')[${n}]?.dataset.yourMoveWork`;
		const moves: number[] = [];
		await browser.click('[data-your-move-part="going"] [data-your-move-work] button');
		for (let n = 0; n < TIMES; n++) {
			const words = n % 2 === 0 ? "Move down" : "Move up";
			const button = `[...document.querySelectorAll("[data-your-move-details] button")].find((one) => one.textContent === "${words}")`;
			await browser.wait(`${button} !== undefined`);
			moves.push(await timed(`window.first = ${name(0)}, ${button}.click()`, `${name(0)} !== window.first`));
			await new Promise((r) => setTimeout(r, 300));
		}
		show("press on Move until the row has moved", moves);
	} finally {
		await page.close(context);
		await Promise.all(folders.map((folder) => rm(folder, { recursive: true, force: true })));
	}
});
