// Draws the README's pictures: the list with a question that has steps and a picture, a failure, work and a finished
// thread, on a desktop and a phone; and the sidebar without this plugin and with it. Runs only when asked:
// YOUR_MOVE_PICTURES=<folder>, QUESTION_CARDS=<its folder>.

import { execFileSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { callAnswer, DESKTOP, openPage, owner, PHONE, TEST_MODEL_PROVIDER } from "@earendil-works/pi-roam/v1/testing";
import {
	addYourMove,
	asking,
	pluginFolders,
	say,
	startWork,
	threadsIn,
	type World,
	withWork,
	workshop,
} from "./world.ts";

const folder = process.env.YOUR_MOVE_PICTURES;
const questionCards = process.env.QUESTION_CARDS;

it("draws the README's pictures", { skip: folder === undefined || questionCards === undefined }, async () => {
	const plugins = [...(await pluginFolders()), questionCards!, TEST_MODEL_PROVIDER];
	const page = await openPage({ plugins, as: owner, viewport: DESKTOP, colorScheme: "dark" }, context);
	const { browser } = page;
	const world: World = { server: page.server, owner: page.as };
	try {
		const question = [
			"Which shelf should the shop get?",
			"1. Turn the drawing.",
			"2. Run this to see the prices:",
			"$ shop prices --shelf",
		].join("\n");
		const html = `<body style="margin:0;background:#1d2b33;display:grid;place-items:center;height:100vh"><svg width="220" viewBox="0 0 22 16"><path d="M2 2h18v2H2zM2 8h18v2H2zM2 2h1v13H2zM19 2h1v13h-1z" fill="#e8b36a"/></svg>`;
		const code = [
			`const { widget } = await tools.pi__html_widgets__widget__make({ name: "Shelf", html: ${JSON.stringify(html)} });`,
			`return await tools.pi__things__workspace__ask({ question: ${JSON.stringify(question)} + "\\npicture: " + widget,`,
			`choices: ["Oak (recommended)\\nLasts, and costs 40 more.", "Pine\\nCheaper, and marks easily."] });`,
		].join("\n");
		const at = await workshop(world, [], [callAnswer("codemode", { code }), "I asked."], ["The notes are written."]);
		const list = await addYourMove(world, at.place);
		const [broken, busy] = await threadsIn(world, at.place, [
			{ name: "Book the venue", answers: "fails" },
			{ name: "Plan the garden", answers: [SAYS_HOW_FAR, WORKS] },
		]);
		await say(world, at.done, "Do it", "I asked.");
		await say(world, at.open, "Do it", "The notes are written.");
		await say(world, broken!, "Do it", "no_model");
		await startWork(world, busy!, "Do it");
		await withWork(world, { place: at.place, list }, async (plan, ctx) => {
			for (const work of [
				{ id: "shelf", title: "A shelf for the shop", standing: "in-use" },
				{ id: "garden", title: "The garden behind it" },
				{ id: "sign", title: "A sign over the door", note: "Wait for the name." },
				{ id: "till", title: "A new till", standing: "in-use" },
				{ id: "van", title: "Paint the van", waitsFor: "dry weather" },
				{ id: "notes", title: "Notes for the staff", standing: "done" },
			] as const)
				await plan.change(work, ctx);
			await plan.change({ id: "shelf", chats: [at.done] }, ctx);
			await plan.change({ id: "garden", chats: [busy!] }, ctx);
		});
		for (const [name, viewport] of [
			["desktop", DESKTOP],
			["phone", PHONE],
		] as const) {
			await browser.size(viewport);
			await page.open(`/at/w/${at.coordinator}?app=pi.coding.app`);
			await browser.click("[data-your-move-chip='2']");
			await new Promise((done) => setTimeout(done, 2500));
			const shot = (await browser.call("Page.captureScreenshot", { format: "png" })) as { data: string };
			await writeFile(join(folder!, `${name}.png`), Buffer.from(shot.data, "base64"));
		}
	} finally {
		await page.close(context);
	}
});

it("draws the sidebar before and after", { skip: folder === undefined }, async () => {
	const [own, ...others] = await pluginFolders();
	for (const [name, plugins] of [
		["before", others],
		["after", [own!, ...others]],
	] as const) {
		const page = await openPage(
			{ plugins: [...plugins, TEST_MODEL_PROVIDER], as: owner, viewport: DESKTOP, colorScheme: "dark" },
			context,
		);
		const { browser } = page;
		const world: World = { server: page.server, owner: page.as };
		try {
			const at = await workshop(world, [], [asking("Which shelf?"), "I asked."], ["The notes are written."]);
			if (name === "after") await addYourMove(world, at.place);
			const [broken, ...busy] = await threadsIn(world, at.place, [
				{ name: "Book the venue", answers: "fails" },
				...["Plan the garden", "Paint the van"].map((thread) => ({ name: thread, answers: [WORKS] })),
			]);
			await say(world, at.done, "Do it", "I asked.");
			await say(world, at.open, "Do it", "The notes are written.");
			await say(world, broken!, "Do it", "no_model");
			for (const thread of busy) await startWork(world, thread, "Do it");
			await page.open(`/at/w/${at.open}?app=pi.coding.app`);
			await browser.wait(`document.querySelector('[data-coding-row="${busy[1]}"]') !== null`);
			await new Promise((done) => setTimeout(done, 2500));
			const clip = { x: 0, y: 70, width: 304, height: 300, scale: 2.5 };
			const shot = (await browser.call("Page.captureScreenshot", { format: "png", clip })) as { data: string };
			await writeFile(join(folder!, `sidebar-${name}.png`), Buffer.from(shot.data, "base64"));
		} finally {
			await page.close(context);
		}
	}
	const [before, after] = ["before", "after"].map((name) => join(folder!, `sidebar-${name}.png`));
	// ImageMagick, as on the machine that draws them.
	execFileSync("magick", [before!, "-size", "40x750", "xc:#3a3f42", after!, "+append", join(folder!, "sidebar.png")]);
});

const WORKS = callAnswer("bash", { command: "sleep 60" });
const SAYS_HOW_FAR = callAnswer("codemode", {
	code: "await tools.badlogic__coordinator__coordinator__note({ line: '2 of 3: choosing the plants' }); return 'Said so.';",
});
