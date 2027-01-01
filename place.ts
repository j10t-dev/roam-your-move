// Which list counts where more than one is there. Pure. A list in a chat itself is beside no chats: an earlier version let
// one be added there, and it never counts.

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { YourMoveId } from "./contract.ts";

/** A place with Your move, and its list. */
export type Place = { readonly place: WorkspaceId; readonly list: YourMoveId };

/** A list as seen from somewhere, the nearest last. `from`: where it was added; `null`: right there. */
export type SeenList = { readonly list: YourMoveId; readonly from: WorkspaceId | null };

/** The list a chat that sees `lists` has. */
export function listFor(lists: readonly SeenList[]): Place | undefined {
	const nearest = lists.findLast(({ from }) => from !== null);
	return nearest?.from ? { place: nearest.from, list: nearest.list } : undefined;
}

/** What the list `opened` shows at a workspace or a chat; `instead`: another than itself, as it doesn't count. */
export function listAt(
	lists: readonly SeenList[],
	opened: YourMoveId,
	{ workspace, isChat }: { readonly workspace: WorkspaceId; readonly isChat: boolean },
): (Place & { readonly instead: boolean }) | undefined {
	const seen = lists.find(({ list }) => list === opened);
	if (seen === undefined) return undefined;
	const place = seen.from ?? (isChat ? undefined : workspace);
	if (place !== undefined) return { place, list: opened, instead: false };
	const counts = listFor(lists);
	return counts && { ...counts, instead: true };
}
