// The number at the top of every chat of the workspace, which opens the list beside it. It stays in sight, so the tab has none.

import { Button } from "@earendil-works/elanor-react";
import { TaskAltIcon, useMessages } from "@earendil-works/pi-roam/v1/web";
import { TitleBarItem } from "@earendil-works/pi-roam/v1/web/chrome";
import type { SideCommandsProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { useEffect } from "react";
import { goesAlongTo, openBeside } from "./follow.ts";
import { messages } from "./messages.ts";
import type { Place } from "./place.ts";
import { countOf, useParts, usePlace } from "./use-parts.ts";

/**
 * The chip in the window's title bar; nothing where there is no Your move. Roam mounts a side view's `commands` with
 * every chat of the Coding app, whichever of its tabs shows, and hands them what opens the view: the one place from
 * which a plugin reaches the title bar for a chat.
 */
export function YourMoveChip({ session, open }: SideCommandsProps<"list">) {
	const hold = usePlace(session);
	const isThere = hold.kind === "ready";
	useEffect(() => {
		if (isThere && goesAlongTo(session)) openBeside(() => open("list"));
	}, [isThere, session, open]);
	return hold.kind !== "ready" ? null : (
		<TitleBarItem id="j10t.your-move.chip">
			<Chip onOpen={() => open("list")} place={hold} />
		</TitleBarItem>
	);
}

function Chip({ place, onOpen }: { readonly place: Place; readonly onOpen: () => void }) {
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
