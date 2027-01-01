// Our Settled plugin (github.com/j10t-dev/roam-settled), by its marks' names: whether a session is settled for the
// person, and settling it. As its `contract.ts` and `marks.ts` say it, and one thing more: a thread that failed after it was
// settled isn't. An answer to its question can set it to work without a message that Roam's list would show.

import type { Context, EpochMs, MyMarks, SessionId } from "@earendil-works/pi-roam/v1";
import type { PlainAccess } from "@earendil-works/pi-roam/v1/web";
import type { RowStatus } from "@earendil-works/pi-roam/v1/web/sessions";
import { SettledAsFailed } from "./contract.ts";

const SETTLED = "j10t.settled.settled";
const SETTLED_UP_TO = "j10t.settled.settled-up-to";
const PINNED = "pi.coding.pinned";

/** Whether a session is settled, with no message since and no work going on. */
export function isSettled({ marks, attention }: RowStatus, touchedAt: EpochMs): boolean {
	const upTo = marks[SETTLED_UP_TO];
	return (
		marks[SETTLED] === true &&
		marks[PINNED] !== true &&
		typeof upTo === "number" &&
		touchedAt <= upTo &&
		attention !== "working" &&
		(attention !== "failed" || marks[SettledAsFailed.name] === upTo)
	);
}

/** Settles `session` for the person, up to its message at `upTo`. */
export async function settle(
	marks: Pick<PlainAccess<typeof MyMarks>, "set">,
	{ session, upTo, failed }: { readonly session: SessionId; readonly upTo: EpochMs; readonly failed: boolean },
	ctx: Context,
): Promise<void> {
	const set = (mark: string, value: boolean | number) =>
		marks.set({ workspace: session, row: session, mark, value }, ctx);
	if (failed) await set(SettledAsFailed.name, upTo);
	await set(SETTLED_UP_TO, upTo);
	await set(SETTLED, true);
	await set(PINNED, false);
}
