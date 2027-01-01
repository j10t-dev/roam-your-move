// The creatures in Roam's sidebar. This part draws nothing itself: for every list the reader has, it puts the rules for
// that place's rows on the page while the sidebar is there. What a row shows comes from where the list's rows come from.

import { idOf, reportError, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { useMessages, useSelection } from "@earendil-works/pi-roam/v1/web";
import { Component, type ReactNode, useLayoutEffect } from "react";
import { YourMoveKind, YourMoveLists } from "./contract.ts";
import { messages } from "./messages.ts";
import type { Place } from "./place.ts";
import { chatRules, foldedRules } from "./rail-rules.ts";
import { useStandWords } from "./stand-words.ts";
import { type AskedHold, useAsked } from "./use-asked.ts";
import { countOf, usePartsWith } from "./use-parts.ts";

/** See the file's head. `root`: where the sidebar begins. */
export function RailCreatures({ root }: { readonly root: WorkspaceId }) {
	return (
		<Contained>
			<EveryPlace root={root} />
		</Contained>
	);
}

/** The sidebar's own list, so that moving about in the app opens no new ones. */
const SCREEN = { screen: "j10t.your-move.rail" };

function EveryPlace({ root }: { readonly root: WorkspaceId }) {
	const lists = useSelection(YourMoveLists, { workspace: root, ...SCREEN });
	const asked = useAsked();
	if (lists.kind !== "ready") return null;
	return lists.rows.map(({ row, kind, parent }) => {
		const list = idOf(YourMoveKind, { thing: row, kind });
		return list === undefined ? null : (
			<Contained key={list}>
				<PlaceRows asked={asked} place={{ place: parent, list }} />
			</Contained>
		);
	});
}

function PlaceRows({ asked, place }: { readonly asked: AskedHold; readonly place: Place }) {
	const { t } = useMessages(messages);
	const words = useStandWords();
	const hold = usePartsWith(asked, place);
	const count = countOf(hold);
	// Where the questions can't be read, nothing is said rather than something wrong: the rows are Roam's own.
	if (hold.kind !== "ready" || typeof count !== "number") return null;
	return (
		<>
			{[...hold.stands].map(([session, { pose, calls, line }]) => (
				<Rules
					key={session}
					rules={chatRules({
						session,
						pose,
						isChief: session === hold.chief,
						word: calls && { text: words.call(calls), tone: calls === "failed" ? "negative" : "warning" },
						line: line && words.line(line),
					})}
				/>
			))}
			{count === 0 ? null : <Rules rules={foldedRules(place.place, t("needYou", count))} />}
		</>
	);
}

/**
 * Applies `rules` to the page while it is mounted: a sheet of its own, as the page's policy refuses `<style>`. One for
 * each row, so that a chat that goes from reading to running has only its own read again.
 */
function Rules({ rules }: { readonly rules: string }) {
	// Before the paint, so that a row isn't seen both ways.
	useLayoutEffect(() => {
		const sheet = new CSSStyleSheet();
		sheet.replaceSync(rules);
		document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
		return () => {
			document.adoptedStyleSheets = document.adoptedStyleSheets.filter((each) => each !== sheet);
		};
	}, [rules]);
	return null;
}

/** Keeps an error in here from taking the sidebar with it: the rows are then Roam's own. */
class Contained extends Component<{ readonly children: ReactNode }, { readonly failed: boolean }> {
	override state = { failed: false };

	static getDerivedStateFromError(): { readonly failed: boolean } {
		return { failed: true };
	}

	override componentDidCatch(error: unknown): void {
		reportError("your move: the creatures in the sidebar", error);
	}

	override render(): ReactNode {
		return this.state.failed ? null : this.props.children;
	}
}
