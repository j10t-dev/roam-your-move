// What a chat is at, told from the tool its agent calls. Pure.

import type { Doing } from "./creature.ts";

/** What calling the tool `name` shows an agent to be doing; `undefined`: nothing new, as for a script, whose own calls say it. */
export function doingOf(name: string): Doing | undefined {
	if (name === "bash") return "running";
	if (name.startsWith("pi__subagents__")) return "helpers";
	const verb = name.split("__").at(-1)!;
	if (READS.test(verb)) return "reading";
	if (WRITES.test(verb)) return "writing";
	return undefined;
}

const READS = /^(read|search|list|look|find|grep|fetch|open|show|things|workspaces|tabs|screenshot)/;
const WRITES = /^(write|edit|make|change|draw|create|add|update|rename)/;
