// The number at the top of every chat of the workspace, which opens the list beside it, and the same number on its tab.

import { Button } from "@earendil-works/elanor-react";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { TaskAltIcon, useMessages } from "@earendil-works/pi-roam/v1/web";
import { TitleBarItem } from "@earendil-works/pi-roam/v1/web/chrome";
import type { SideCommandsProps, SideTabNameProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { useEffect } from "react";
import { messages } from "./messages.ts";
import { countOf, useParts, usePlace } from "./use-parts.ts";

/**
 * The chip in the window's title bar; nothing where there is no Your move. Roam mounts a side view's `commands` with
 * every chat of the Coding app, whichever of its tabs shows, and hands them what opens the view: the one place from
 * which a plugin reaches the title bar for a chat.
 */
export function YourMoveChip({ session, open }: SideCommandsProps<"list">) {
	const hold = usePlace(session);
	return hold.kind !== "ready" ? null : (
		<TitleBarItem id="j10t.your-move.chip">
			<Chip onOpen={() => open("list")} place={hold.place} />
		</TitleBarItem>
	);
}

function Chip({ place, onOpen }: { readonly place: WorkspaceId; readonly onOpen: () => void }) {
	const { t } = useMessages(messages);
	const count = countOf(useParts(place));
	const calls = count === "unknown" || (count !== "loading" && count > 0);
	return (
		<Button
			data-your-move-chip={count}
			density="compact"
			hierarchy={calls ? "primary" : "tertiary"}
			iconStart={<TaskAltIcon />}
			onClick={onOpen}
		>
			{count === "unknown" ? t("unknown") : calls ? t("needYou", count) : t("title")}
		</Button>
	);
}

/** Names the list's tab with the number. */
export function YourMoveTabName({ session, onName }: SideTabNameProps<"list">) {
	const hold = usePlace(session);
	return hold.kind !== "ready" ? null : <TabName onName={onName} place={hold.place} />;
}

function TabName({ place, onName }: { readonly place: WorkspaceId } & Pick<SideTabNameProps<"list">, "onName">) {
	const { t } = useMessages(messages);
	const count = countOf(useParts(place));
	const name =
		count === "unknown"
			? t("titleCount", "?")
			: count === "loading" || count === 0
				? undefined
				: t("titleCount", String(count));
	useEffect(() => onName(name), [onName, name]);
	return null;
}
