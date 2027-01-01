// What we add to Roam's sidebar: each workspace's creature, its main chat first, and a "!" where a chat needs the reader.
// This part draws nothing itself: it puts rules for the rows on the page while the sidebar is there. Who needs the reader
// comes from where the list's rows come from.

import { idOf, reportError, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { useMessages, useSelection, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { Component, type ReactNode, useLayoutEffect } from "react";
import { YourMoveKind, YourMoveLists } from "./contract.ts";
import type { Pose } from "./creature.ts";
import { messages } from "./messages.ts";
import type { Place } from "./place.ts";
import { callRules, creatureRules, foldedRules, mainChatRules } from "./rail-rules.ts";
import { useStandWords } from "./stand-words.ts";
import { type AskedHold, useAsked } from "./use-asked.ts";
import { countOf, useCoordinator, usePartsWith } from "./use-parts.ts";

/** See the file's head. `root`: where the sidebar begins. */
export function RailSigns({ root }: { readonly root: WorkspaceId }) {
	return (
		<Contained>
			<EveryPlace root={root} />
		</Contained>
	);
}

/** The sidebar's own list, so that moving about in the app opens no new ones. */
const SCREEN = { screen: "j10t.your-move.rail" };
const CHILDREN = ["children"] as const;

/** A creature for each workspace the sidebar begins with, those further in keep Roam's icon; a "!" for each list. */
function EveryPlace({ root }: { readonly root: WorkspaceId }) {
	const children = useWorkspace(root, CHILDREN);
	const lists = useSelection(YourMoveLists, { workspace: root, ...SCREEN });
	const asked = useAsked();
	const workspaces =
		children.kind === "ready"
			? children.held.data.children.rows
					.filter(({ kind }) => kind !== SessionWorkspace.name)
					.map(({ workspace }) => workspace)
			: [];
	const places: readonly Place[] =
		lists.kind === "ready"
			? lists.rows.flatMap(({ row, kind, parent }) => {
					const list = idOf(YourMoveKind, { thing: row, kind });
					return list === undefined ? [] : [{ place: parent, list }];
				})
			: [];
	const listed = new Set(places.map(({ place }) => place));
	return (
		<>
			{workspaces
				.filter((workspace) => !listed.has(workspace))
				.map((workspace) => (
					<Contained key={workspace}>
						<Creature place={workspace} pose="finished" />
					</Contained>
				))}
			{places.map((place) => (
				<Contained key={place.list}>
					<PlaceRows asked={asked} hasCreature={workspaces.includes(place.place)} place={place} />
				</Contained>
			))}
		</>
	);
}

/** The creature of `place`: at its main chat, or where it has none or is folded, at its own row. */
function Creature({ place, pose }: { readonly place: WorkspaceId; readonly pose: Pose }) {
	const main = useCoordinator(place);
	return (
		<>
			<Rules rules={creatureRules(place, main !== undefined)} />
			{main === undefined ? null : <Rules rules={mainChatRules(main, place, pose)} />}
		</>
	);
}

function PlaceRows({
	asked,
	hasCreature,
	place,
}: {
	readonly asked: AskedHold;
	readonly hasCreature: boolean;
	readonly place: Place;
}) {
	const { t } = useMessages(messages);
	const words = useStandWords();
	const hold = usePartsWith(asked, place);
	const count = countOf(hold);
	// Where the questions can't be read, nothing is said rather than something wrong: the signs are Roam's own.
	const stands = hold.kind === "ready" && typeof count === "number" ? hold.stands : undefined;
	const main = hold.kind === "ready" ? hold.chief : undefined;
	return (
		<>
			{hasCreature ? <Creature place={place.place} pose={(main && stands?.get(main)?.pose) ?? "finished"} /> : null}
			{[...(stands ?? [])].map(([session, { calls }]) =>
				// A failed one has Roam's own red sign.
				calls === undefined || calls === "failed" ? null : (
					<Rules key={session} rules={callRules(session, words.call(calls))} />
				),
			)}
			{typeof count !== "number" || count === 0 ? null : (
				<Rules rules={foldedRules(place.place, t("needYou", count))} />
			)}
		</>
	);
}

/**
 * Applies `rules` to the page while it is mounted: a sheet of its own, as the page's policy refuses `<style>`. One for
 * each row, so that a change in one has only its own read again.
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
		reportError("your move: the signs in the sidebar", error);
	}

	override render(): ReactNode {
		return this.state.failed ? null : this.props.children;
	}
}
