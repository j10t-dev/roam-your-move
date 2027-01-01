// Runs the tests matching a pattern on a copy of the plugin as an install has it: with the packages it depends on, and
// Roam's own beside it. Roam 1.12.0's build refuses its own contracts when Roam's package lies inside the plugin's
// folder, where `npm install` puts it. Three files run at once: more only makes each cost more on a busy machine.
// Usage: node scripts/test.ts "test/*.test.ts"

import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const folder = mkdtempSync(join(tmpdir(), "roam-plugin-"));
const copy = join(folder, basename(ROOT));
try {
	cpSync(ROOT, copy, {
		recursive: true,
		filter: (source) => !["node_modules", ".git"].includes(relative(ROOT, source)),
	});
	for (const dependency of installedDependencies()) {
		cpSync(dependency, join(copy, relative(ROOT, dependency)), { recursive: true });
	}
	symlinkSync(join(ROOT, "node_modules"), join(folder, "node_modules"));
	const { status } = spawnSync(
		process.execPath,
		[
			"--disable-warning=ExperimentalWarning",
			"--import",
			"./scripts/keep-builds.ts",
			"--import",
			"@earendil-works/pi-roam/v1/testing/register",
			"--test",
			"--test-concurrency=3",
			"--test-timeout=120000",
			"--test-force-exit",
			...process.argv.slice(2),
		],
		{ cwd: copy, stdio: "inherit" },
	);
	process.exitCode = status ?? 1;
} finally {
	rmSync(folder, { recursive: true, force: true });
}

/** The folders of the packages an install brings: no development ones, and not Roam, a peer. */
function installedDependencies(): string[] {
	const listed = execFileSync("npm", ["ls", "--omit=dev", "--omit=peer", "--all", "--parseable"], {
		cwd: ROOT,
		encoding: "utf8",
		stdio: ["ignore", "pipe", "ignore"],
	});
	return listed.split("\n").filter((folder) => folder.includes("node_modules"));
}
