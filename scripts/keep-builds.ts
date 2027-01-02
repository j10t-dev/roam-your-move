// Loaded before the tests (`node --import ./scripts/keep-builds.ts`): lets test servers share what Roam's own code comes
// to once it is built and compiled. Every server loads Roam's 40 plugins, one that shows a page builds that too, and each
// chat is a process that compiles all of it: most of what the first case on a server costs.
//
// Roam's tests already share all this, by caches which Roam leaves off where it is installed as a package. This turns
// them on. They are kept on disk for this version of Roam, and each part is used only while every file it was made from
// holds the same bytes; V8 itself turns down compiled code that isn't of the script it gets. The plugin under test is
// always built anew. Should a later Roam change these modules, the tests run as before, only slower, and this says so.

import { mkdirSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROAM_TESTING = import.meta.resolve("@earendil-works/pi-roam/v1/testing/register");
const { version } = JSON.parse(readFileSync(new URL("../../../../package.json", ROAM_TESTING), "utf8"));

/** In `node_modules/.cache`, beside the Roam the tests run. */
const KEPT = fileURLToPath(new URL(`../../../../../../.cache/roam-builds/${version}`, ROAM_TESTING));
const WORKERS = join(KEPT, "workers");
mkdirSync(WORKERS, { recursive: true });
process.env.PI_ROAM_FACET_CACHE ??= KEPT;
process.env.PI_ROAM_TEST_WORKER_CACHE ??= WORKERS;

/** What switches a cache off in a module of Roam's where Roam is a package, and what stands there without that. */
type Cache = { readonly module: string; readonly off: string; readonly on: string };
const CACHES: readonly Cache[] = [
	// The built plugins of Roam's own.
	{
		module: "facet-cache.js",
		off: "INSTALLED || process.env.PI_ROAM_FACET_CACHE",
		on: "process.env.PI_ROAM_FACET_CACHE",
	},
	// The built page without plugins. Its key names the folder the tests run in, which is new each time and not in it.
	{
		module: "test-server.js",
		off: "INSTALLED ? undefined : new PageBuildMemo(job === undefined ? undefined : dirname(job))",
		on: `new PageBuildMemo(${JSON.stringify(KEPT)})`,
	},
	{ module: "page-build.js", off: "process.cwd(),", on: "" },
	// The compiled server.
	{
		module: "test-server.js",
		off: `INSTALLED || job === undefined ? undefined : new CodeCache(join(dirname(job), "server-v8"))`,
		on: `new CodeCache(${JSON.stringify(join(KEPT, "server"))})`,
	},
	// The compiled process of a chat, for a server of its own folder, before its first chat starts.
	{
		module: "test-server.js",
		off: "const server = await startServer({",
		on: `if (owned === undefined && options.dataDir === undefined)
			await (await import("./worker-cache.js")).warmWorkers(inOneDirectory(dataDir).cache);
		const server = await startServer({`,
	},
];

registerHooks({
	load: (url, context, next) => {
		const loaded = next(url, context);
		const caches = CACHES.filter(({ module }) => url === new URL(`testing/${module}`, ROAM_TESTING).href);
		if (caches.length === 0 || loaded.source === undefined || loaded.source === null) return loaded;
		let source = typeof loaded.source === "string" ? loaded.source : new TextDecoder().decode(loaded.source);
		for (const { off, on } of caches) {
			if (!source.includes(off)) console.error(`keep-builds: Roam ${version} changed ${url}; it is slower now.`);
			source = source.replace(off, () => on);
		}
		return { ...loaded, source };
	},
});
