// Where a press on a workspace's row in Roam's sidebar leads: to its main chat, and on the "!" of a folded one to the chat
// that has waited longest. Roam's own link leads to the workspace, which opens in Coordinator's overview. The row's menu has
// both ways, for the keyboard too.

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CallSplitIcon, ForumIcon, navigate } from "@earendil-works/pi-roam/v1/web";
import type { RailAction } from "@earendil-works/pi-roam/v1/web/coding";
import { useEffect } from "react";
import { messages } from "./messages.ts";
import { yourMovePlugin } from "./plugin.ts";

/** The addresses a row leads to. */
export type Ways = {
	/** Its main chat; `undefined`: it has none, and the row is Roam's own. */
	readonly main: string | undefined;
	/** The chat that has waited longest for the person, at its question; `undefined`: none waits. */
	readonly waiting: string | undefined;
};

/** The rows on the page that lead elsewhere than Roam's. Kept here, as a menu item can read nothing of the page's. */
const ways = new Map<WorkspaceId, Ways>();

/** Leads the row of `place` by `main` and `waiting` while the sidebar shows it. */
export function useWays(place: WorkspaceId, { main, waiting }: Ways): void {
	useEffect(() => {
		ways.set(place, { main, waiting });
		return () => {
			ways.delete(place);
		};
	}, [place, main, waiting]);
}

/** Takes the presses on those rows, before Roam's own link does, while it is mounted. */
export function usePresses(): void {
	useEffect(() => {
		const press = (event: MouseEvent) => {
			const to = wayOf(event);
			if (to === undefined) return;
			event.preventDefault();
			event.stopPropagation();
			const isBeside = event.button === 1 || event.metaKey || event.ctrlKey || event.shiftKey;
			if (isBeside) window.open(to, "_blank", "noopener");
			else navigate(to);
		};
		document.addEventListener("click", press, { capture: true });
		// The middle button's.
		document.addEventListener("auxclick", press, { capture: true });
		return () => {
			document.removeEventListener("click", press, { capture: true });
			document.removeEventListener("auxclick", press, { capture: true });
		};
	}, []);
}

/** Where a press leads; `undefined`: wherever Roam takes it. */
function wayOf({ target, button, clientX }: MouseEvent): string | undefined {
	if (button > 1 || !(target instanceof Element)) return undefined;
	// The link covers its whole row but the arrow and the ⋯, so what of it was pressed is told by where.
	const link = target.closest<HTMLElement>("[data-coding-rail] a[data-coding-row]");
	const row = link?.parentElement;
	const way = ways.get(link?.dataset.codingRow as WorkspaceId);
	if (way === undefined || !row) return undefined;
	const isFolded = row.querySelector(':scope > [data-coding-fold][aria-expanded="false"]') !== null;
	const end = row.lastElementChild?.getBoundingClientRect().left ?? Number.POSITIVE_INFINITY;
	// Enter on the link is a click at 0.
	return isFolded && way.waiting !== undefined && clientX >= end ? way.waiting : way.main;
}

/** In the menu of such a row. */
export const MENU_ITEMS: readonly RailAction[] = [
	{
		id: yourMovePlugin.id("open-waiting"),
		title: messages.message("openWaiting"),
		icon: ForumIcon,
		order: 1,
		appliesTo: (row) => row.kind === "workspace" && ways.get(row.workspace)?.waiting !== undefined,
		run: async (row) => {
			const waiting = ways.get(row.workspace)?.waiting;
			if (waiting !== undefined) navigate(waiting);
		},
	},
	{
		id: yourMovePlugin.id("open-overview"),
		title: messages.message("openOverview"),
		icon: CallSplitIcon,
		order: 11,
		appliesTo: (row) => row.kind === "workspace" && ways.get(row.workspace)?.main !== undefined,
		run: async (row, _ctx, links) => links.open({ kind: "workspace", workspace: row.workspace }),
	},
];
