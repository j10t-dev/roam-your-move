// Our Settled plugin (github.com/j10t-dev/roam-settled), by its marks' names: whether a session is settled for the
// person, and settling it, as its `contract.ts` and `marks.ts` say it.

import type { Context, EpochMs, MyMarks, SessionId } from "@earendil-works/pi-roam/v1";
import type { PlainAccess } from "@earendil-works/pi-roam/v1/web";
import type { RowStatus } from "@earendil-works/pi-roam/v1/web/sessions";

const SETTLED = "j10t.settled.settled";
const SETTLED_UP_TO = "j10t.settled.settled-up-to";
/** Whether its last run had failed by then: otherwise a failure brings it back. */
const SETTLED_FAILED = "j10t.settled.settled-failed";
const PINNED = "pi.coding.pinned";

/** Whether a session is settled, with no message since, no work going on and no run that failed since. */
export function isSettled({ marks, attention }: RowStatus, touchedAt: EpochMs): boolean {
	const upTo = marks[SETTLED_UP_TO];
	return (
		marks[SETTLED] === true &&
		marks[PINNED] !== true &&
		typeof upTo === "number" &&
		touchedAt <= upTo &&
		attention !== "working" &&
		(attention !== "failed" || marks[SETTLED_FAILED] === true)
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
	await set(SETTLED_UP_TO, upTo);
	await set(SETTLED_FAILED, failed);
	await set(SETTLED, true);
	await set(PINNED, false);
}
