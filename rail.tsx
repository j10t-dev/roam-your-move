// What we add to Roam's sidebar: each workspace's creature with a child for each thread at work, one row for a workspace
// and its main chat, and a "!" where a chat needs the reader. This part draws nothing itself: it puts rules for the rows on
// the page while the sidebar is there. Who needs the reader comes from where the list's rows come from.

import { idOf, reportError, type SessionId, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { useLinks, useMessages, useSelection, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { Component, type ReactNode, useLayoutEffect } from "react";
import { YourMoveKind, YourMoveLists } from "./contract.ts";
import { isDoing } from "./creature.ts";
import { kidsOf } from "./kids.ts";
import { messages } from "./messages.ts";
import type { Place } from "./place.ts";
import { usePresses, useWays, type Ways } from "./rail-press.tsx";
import { callRules, creatureRules, foldedRules, mainChatRules } from "./rail-rules.ts";
import { useStandWords } from "./stand-words.ts";
import { firstWaiting, type Waiting } from "./stands.ts";
import { ToChat } from "./to-chat.tsx";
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

/** For each workspace the sidebar begins with a creature, those further in keep Roam's icon; for each list its "!"s. */
function EveryPlace({ root }: { readonly root: WorkspaceId }) {
	const children = useWorkspace(root, CHILDREN);
	const lists = useSelection(YourMoveLists, { workspace: root, ...SCREEN });
	const asked = useAsked();
	usePresses();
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
						<WorkspaceRow atWork={NONE} isCalling={false} place={workspace} />
						<Leads place={workspace} waiting={undefined} />
					</Contained>
				))}
			{places.map((place) => (
				<Contained key={place.list}>
					<PlaceRows asked={asked} isTop={workspaces.includes(place.place)} place={place} />
				</Contained>
			))}
		</>
	);
}

const NONE: readonly SessionId[] = [];

/** The row of `place`: its creature, a child for each thread `atWork`, and its main chat, which may be the one calling. */
function WorkspaceRow({
	place,
	atWork,
	isCalling,
}: {
	readonly place: WorkspaceId;
	readonly atWork: readonly SessionId[];
	readonly isCalling: boolean;
}) {
	const main = useCoordinator(place);
	return (
		<>
			<Rules rules={creatureRules(place, kidsOf(place, atWork))} />
			{main === undefined ? null : <Rules rules={mainChatRules(place, main, isCalling)} />}
		</>
	);
}

/** Where a press on the row of `place` leads: its main chat, or on its "!" the chat `waiting` for the reader. */
function Leads({ place, waiting }: { readonly place: WorkspaceId; readonly waiting: Waiting | undefined }) {
	const links = useLinks();
	const chat = useCoordinator(place);
	const main = chat && links.href({ kind: "workspace", workspace: chat });
	if (waiting === undefined) return <Led main={main} place={place} waiting={undefined} />;
	return (
		<ToChat at={waiting.at} session={waiting.session}>
			{(href) => <Led main={main} place={place} waiting={href} />}
		</ToChat>
	);
}

function Led({ place, ...ways }: Ways & { readonly place: WorkspaceId }) {
	useWays(place, ways);
	return null;
}

function PlaceRows({
	asked,
	isTop,
	place,
}: {
	readonly asked: AskedHold;
	readonly isTop: boolean;
	readonly place: Place;
}) {
	const { t } = useMessages(messages);
	const words = useStandWords();
	const hold = usePartsWith(asked, place);
	const count = countOf(hold);
	// Where the questions can't be read, nothing is said rather than something wrong: the signs are Roam's own.
	const stands = [...(hold.kind === "ready" && typeof count === "number" ? hold.stands : [])];
	const main = hold.kind === "ready" ? hold.chief : undefined;
	const atWork = stands.flatMap(([session, { pose }]) => (session !== main && isDoing(pose) ? [session] : []));
	// A failed one has Roam's own red sign.
	const calling = stands.flatMap(([session, { calls }]) =>
		calls === undefined || calls === "failed" ? [] : [{ session, needs: words.call(calls) }],
	);
	return (
		<>
			{isTop ? (
				<WorkspaceRow
					atWork={atWork}
					isCalling={calling.some(({ session }) => session === main)}
					place={place.place}
				/>
			) : null}
			<Leads
				place={place.place}
				waiting={hold.kind === "ready" && typeof count === "number" ? firstWaiting(hold.board) : undefined}
			/>
			{calling.map(({ session, needs }) => (
				<Rules key={session} rules={callRules(session, needs)} />
			))}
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
