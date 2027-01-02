// The number in the title bar, of all that needs the reader anywhere. Beside a chat it opens the list next to it; on every
// other page, such as Coordinator's own view, which has no sidebar, it leads to the list. It stays in sight, so the tab has
// none.

import { Button } from "@earendil-works/elanor-react";
import { PI_WORKSPACE } from "@earendil-works/pi-roam/v1";
import { TaskAltIcon, useLinks, useMessages, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { TitleBarItem } from "@earendil-works/pi-roam/v1/web/chrome";
import { useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import type { SideCommandsProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { useEffect, useLayoutEffect, useSyncExternalStore } from "react";
import { countEvery, EveryPartFrom } from "./every-part.tsx";
import { goesAlongTo, openBeside } from "./follow.ts";
import { messages } from "./messages.ts";

/**
 * Beside a chat of the Coding app; nothing where there is no Your move. Roam mounts a side view's `commands` with every
 * such chat, whichever of its tabs shows, and hands them what opens the view.
 */
export function YourMoveChip({ session, open }: SideCommandsProps<"list">) {
	useEffect(() => {
		if (goesAlongTo(session)) openBeside(() => open("list"));
	}, [session, open]);
	useLayoutEffect(() => chats.add(), []);
	return (
		<EveryPartFrom from={session}>
			{(every) =>
				every.kind === "none" ? null : (
					<TitleBarItem id={ID}>
						<Chip count={countEvery(every)} onOpen={() => open("list")} />
					</TitleBarItem>
				)
			}
		</EveryPartFrom>
	);
}

const INFO = ["info"] as const;
const ID = "j10t.your-move.chip";

/** How many chats on the page bring the number along themselves. */
const chats = (() => {
	let count = 0;
	const told = new Set<() => void>();
	const change = (by: 1 | -1) => {
		count += by;
		for (const tell of told) tell();
	};
	return {
		add: () => {
			change(1);
			return () => change(-1);
		},
		follow: (tell: () => void) => {
			told.add(tell);
			return () => void told.delete(tell);
		},
		count: () => count,
	};
})();

/** On every page where no chat brings it along. */
export function PageChip() {
	const route = useRoute();
	const links = useLinks();
	const hasChat = useSyncExternalStore(chats.follow, chats.count) > 0;
	const isStart = route.kind === "home";
	// The start page is no workspace's: there it is all below Pi itself.
	const pi = useWorkspace(isStart && !hasChat ? PI_WORKSPACE : undefined, INFO);
	const target = route.kind === "target" ? route.target : undefined;
	const from = target?.workspace ?? (isStart && pi.kind === "ready" ? pi.held.data.info.workspace : undefined);
	if (hasChat || from === undefined) return null;
	return (
		<EveryPartFrom from={from} key={from}>
			{(every) => {
				const first = every.kind === "ready" ? every.parts[0]?.at : undefined;
				if (every.kind !== "ready" || first === undefined) return null;
				const isOpen = target?.kind === "thing" && every.parts.some(({ at }) => at.list === target.thing);
				return isOpen ? null : (
					<TitleBarItem id={ID}>
						<Chip
							count={countEvery(every)}
							onOpen={() => links.open({ kind: "thing", workspace: first.place, thing: first.list })}
						/>
					</TitleBarItem>
				);
			}}
		</EveryPartFrom>
	);
}

function Chip({ count, onOpen }: { readonly count: ReturnType<typeof countEvery>; readonly onOpen: () => void }) {
	const { t } = useMessages(messages);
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
