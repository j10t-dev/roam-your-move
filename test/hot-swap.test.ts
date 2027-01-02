// An update of the plugin leaves none of its old code behind, in the page, the server or the workers: a full page, as
// the probe applies it again and again under one.

import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { hotSwapProbe } from "@earendil-works/pi-roam/v1/testing";
import { pluginFolders } from "./world.ts";

// It builds the plugin again and again: 50 seconds on a laptop at rest, and over two minutes on a busy one.
const ROOM = { timeout: 360_000 };

it("GIVEN the plugin in use WHEN it is applied again THEN nothing of the code before stays", ROOM, async () => {
	const folders = await pluginFolders();
	try {
		const report = await hotSwapProbe({ lane: "together", plugins: folders }, context);
		assert.deepEqual([...report.retained, ...report.applyFailures], [], report.text);
	} finally {
		await Promise.all(folders.map((folder) => rm(folder, { recursive: true, force: true })));
	}
});
