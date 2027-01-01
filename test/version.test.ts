import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { it } from "node:test";

const read = async (name: string) => JSON.parse(await readFile(new URL(`../${name}`, import.meta.url), "utf8"));

it("GIVEN a raised version WHEN it is released THEN the three files name the same one, and no library's own is changed", async () => {
	const [{ version }, plugin, lock] = await Promise.all(
		["package.json", "plugin.json", "package-lock.json"].map(read),
	);
	assert.deepEqual([plugin.version, lock.version, lock.packages[""].version], [version, version, version]);
	const wrong = Object.entries<{ version: string; resolved?: string }>(lock.packages).filter(
		([, { version: own, resolved = "" }]) => resolved.endsWith(".tgz") && !resolved.endsWith(`-${own}.tgz`),
	);
	assert.deepEqual(wrong, []);
});
