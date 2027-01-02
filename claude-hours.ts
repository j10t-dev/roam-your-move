// Whether Claude's five hours are used up, from what our Plan usage plugin leaves for other programs in its shared folder
// (github.com/j10t-dev/roam-plan-usage, "The shared folder").

import { readFile } from "node:fs/promises";
import { join } from "node:path";

/** Plan usage's own default, and its own variable for another. */
const SHARED_FOLDER = process.env.PLAN_USAGE_FOLDER ?? "/run/plan-usage";
/** What is left above this lasts a new chat for minutes only. */
const USED_UP_PERCENT = 95;

/** Whether nothing worth beginning with is left at `now`; not where nobody knows. */
export async function claudeIsUsedUp(now: number): Promise<boolean> {
	return isUsedUp(await readFile(join(SHARED_FOLDER, "claude.json"), "utf8").catch(() => ""), now);
}

/** Whether the five hours in `file`, as Plan usage wrote it, are used up at `now`. */
export function isUsedUp(file: string, now: number): boolean {
	try {
		const { five_hour: limit } = JSON.parse(file).answer;
		return limit.utilization >= USED_UP_PERCENT && Date.parse(limit.resets_at) > now;
	} catch {
		// Empty, or of another shape since Plan usage or the company changed it.
		return false;
	}
}
