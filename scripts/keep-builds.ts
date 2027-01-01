// Loaded before the tests (`node --import ./scripts/keep-builds.ts`): lets test servers share the builds of Roam's own
// code. Every server loads Roam's 40 plugins, and one that shows a page builds that too: most of what starting one costs.
//
// Roam's tests already share them, by two caches which Roam leaves off where it is installed as a package. This turns
// them on. Roam's own plugins are kept on disk for this version of Roam, each used only while every file it was made
// from holds the same bytes. The page is kept for the life of a test process. The plugin under test is always built
// anew. Should a later Roam change these modules, the tests run as before, only slower, and this says so.

import { mkdirSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

const ROAM_TESTING = import.meta.resolve("@earendil-works/pi-roam/v1/testing/register");
const { version } = JSON.parse(readFileSync(new URL("../../../../package.json", ROAM_TESTING), "utf8"));

/** In `node_modules/.cache`, beside the Roam the tests run. */
const KEPT = fileURLToPath(new URL(`../../../../../../.cache/roam-builds/${version}`, ROAM_TESTING));
mkdirSync(KEPT, { recursive: true });
process.env.PI_ROAM_FACET_CACHE ??= KEPT;

/** Each cache's module: what switches it off where Roam is a package, and what stands there without that. */
const CACHES = [
	{
		url: new URL("testing/facet-cache.js", ROAM_TESTING).href,
		off: "INSTALLED || process.env.PI_ROAM_FACET_CACHE",
		on: "process.env.PI_ROAM_FACET_CACHE",
	},
	{
		url: new URL("testing/test-server.js", ROAM_TESTING).href,
		off: "INSTALLED ? undefined : new PageBuildMemo",
		on: "new PageBuildMemo",
	},
];

registerHooks({
	load: (url, context, next) => {
		const loaded = next(url, context);
		const cache = CACHES.find((each) => each.url === url);
		if (cache === undefined || loaded.source === undefined || loaded.source === null) return loaded;
		const source = typeof loaded.source === "string" ? loaded.source : new TextDecoder().decode(loaded.source);
		if (!source.includes(cache.off))
			console.error(`keep-builds: Roam ${version} changed ${url}; its builds aren't kept.`);
		return { ...loaded, source: source.replace(cache.off, cache.on) };
	},
});
