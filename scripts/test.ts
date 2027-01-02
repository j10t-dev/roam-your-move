// Runs the tests matching a pattern on a copy of the plugin as an install has it: with the packages it depends on, and
// Roam's own beside it. Roam 1.12.0's build refuses its own contracts when Roam's package lies inside the plugin's
// folder, where `npm install` puts it.
//
// Loading Roam and building its plugins is most of what a file costs, so files share one process where they can. Beside
// it, two at once, a file gets one of its own if it
// - has hooks outside every `describe`, as those would run for the other files too,
// - has `hot-swap` in its name, as it counts what an update leaves behind,
// - has the line `// roam-test: runs alone (<why>)`, for one that changes what all share, such as `TZ`, or that mostly
//   waits, which takes no longer beside the others.
// Usage: node scripts/test.ts "test/*.test.ts"

import { spawn } from "node:child_process";
import { once } from "node:events";
import { cpSync, existsSync, globSync, mkdtempSync, openSync, readFileSync, rmSync, symlinkSync } from "node:fs";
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
	const asked = process.argv.slice(2);
	const options = asked.filter((each) => each.startsWith("--"));
	const files = globSync(
		asked.filter((each) => !each.startsWith("--")),
		{ cwd: copy },
	).sort();
	if (files.length === 0) throw new Error(`no test files: ${asked.join(" ")}`);
	const alone = files.filter((file) => needsOwnProcess(file, readFileSync(join(copy, file), "utf8")));
	const together = files.filter((file) => !alone.includes(file));
	const passed = await Promise.all([
		together.length === 0 || run(copy, ["--test-isolation=none", ...options, ...together]),
		alone.length === 0 || runQuietly(copy, ["--test-concurrency=2", ...options, ...alone]),
	]);
	process.exitCode = passed.every(Boolean) ? 0 : 1;
} finally {
	rmSync(folder, { recursive: true, force: true });
}

function needsOwnProcess(file: string, source: string): boolean {
	return (
		basename(file).includes("hot-swap") ||
		source.includes("// roam-test: runs alone (") ||
		/^(before|after)(Each)?\(/m.test(source)
	);
}

/** As `run`, and shows what the tests print once they are over, so that it stands apart from the run beside it. */
async function runQuietly(cwd: string, args: readonly string[]): Promise<boolean> {
	// A file, as a pipe stays open for as long as anything the tests started has it.
	const printed = join(folder, "printed");
	const file = openSync(printed, "w");
	const passed = await run(cwd, args, file);
	process.stdout.write(readFileSync(printed));
	return passed;
}

/** Whether the tests that `args` name all pass. */
async function run(cwd: string, args: readonly string[], output: "inherit" | number = "inherit"): Promise<boolean> {
	const tests = spawn(
		process.execPath,
		[
			"--disable-warning=ExperimentalWarning",
			"--import",
			"./scripts/keep-builds.ts",
			"--import",
			"@earendil-works/pi-roam/v1/testing/register",
			"--test",
			"--test-timeout=120000",
			"--test-force-exit",
			...args,
		],
		{ cwd, stdio: ["inherit", output, output] },
	);
	const [code] = await once(tests, "exit");
	return code === 0;
}

/**
 * The folders of the packages an install brings: what the plugin depends on, and what those do. Roam leaves out peers, and
 * so its own package, which another plugin names as one. `npm ls` counts it in there, `--omit=peer` or not.
 */
function installedDependencies(): string[] {
	type Package = {
		readonly dependencies?: Readonly<Record<string, string>>;
		readonly optionalDependencies?: Readonly<Record<string, string>>;
		readonly optional?: true;
	};
	const { packages } = JSON.parse(readFileSync(join(ROOT, "package-lock.json"), "utf8")) as {
		readonly packages: Readonly<Record<string, Package>>;
	};
	const found = new Set<string>();
	const follow = (folder: string): void => {
		const { dependencies, optionalDependencies } = packages[folder] ?? {};
		for (const name of Object.keys({ ...dependencies, ...optionalDependencies })) {
			const dependency = placesFor(name, folder).find((place) => place in packages);
			if (dependency === undefined || found.has(dependency)) continue;
			found.add(dependency);
			follow(dependency);
		}
	};
	follow("");
	// An optional one for another kind of machine is in the lockfile only. Any other that is missing fails the copy.
	return [...found]
		.filter((folder) => packages[folder]?.optional !== true || existsSync(join(ROOT, folder)))
		.map((folder) => join(ROOT, folder));
}

/** Where Node looks for a package that the one in `folder` imports: in what it brought itself, then further up. */
function placesFor(name: string, folder: string): string[] {
	const line = folder.split(/(?=\/node_modules\/)/);
	const above = line.map((_, end) => line.slice(0, line.length - end).join(""));
	return [...above.map((each) => `${each}/node_modules/${name}`), `node_modules/${name}`];
}
