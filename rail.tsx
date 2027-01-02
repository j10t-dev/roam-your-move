// What we add to Roam's sidebar: each workspace's creature with a child for each thread that asks, failed or is at work, one row for a workspace
// and its main chat, and a "!" where a chat needs the reader. This part draws nothing itself: it puts rules for the rows on
// the page while the sidebar is there. Who needs the reader comes from where the list's rows come from.

import { idOf, reportError, type SessionId, sessionOf, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { useLinks, useMessages, useSelection, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { Component, type ReactNode, useLayoutEffect } from "react";
import { YourMoveKind, YourMoveLists } from "./contract.ts";
import { workspaceLooks } from "./creature.ts";
import { kidsOf } from "./kids.ts";
import { messages } from "./messages.ts";
import type { Place } from "./place.ts";
import { usePresses, useWays, type Ways } from "./rail-press.tsx";
import { callRules, creatureRules, foldedRules, mainChatRules } from "./rail-rules.ts";
import { useStandWords } from "./stand-words.ts";
import { firstWaiting, type Waiting } from "./stands.ts";
import { ToChat } from "./to-chat.tsx";
import { type AskedHold, useAsked } from "./use-asked.ts";
import { countOf, isAtWork, useCoordinator, useKnowsCoordinator, usePartsWith } from "./use-parts.ts";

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
/** Without a list nobody is known to ask or to have failed. */
const NOBODY: readonly SessionId[] = [];

/** For each workspace the sidebar begins with a creature, while those further in keep Roam's icon; for each list its "!"s. */
function EveryPlace({ root }: { readonly root: WorkspaceId }) {
	const children = useWorkspace(root, CHILDREN);
	const lists = useSelection(YourMoveLists, { workspace: root, ...SCREEN });
	const asked = useAsked();
	usePresses();
	const workspaces = new Map<WorkspaceId, string>();
	if (children.kind === "ready")
		for (const { workspace, kind, name } of children.held.data.children.rows)
			if (kind !== SessionWorkspace.name) workspaces.set(workspace, name);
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
			{[...workspaces].map(([workspace, name]) => (
				<Contained key={workspace}>
					{listed.has(workspace) ? null : (
						<>
							<WorkspaceRow asking={NOBODY} failed={NOBODY} name={name} place={workspace} />
							<MainChat isCalling={false} place={workspace} />
							<Leads place={workspace} waiting={undefined} />
						</>
					)}
				</Contained>
			))}
			{places.map((place) => (
				<Contained key={place.list}>
					<PlaceRows asked={asked} place={place} topName={workspaces.get(place.place)} />
				</Contained>
			))}
		</>
	);
}

/** The row of `place`: its creature, asleep while nothing in it works, and a child for each thread `asking`, `failed` or at work. */
function WorkspaceRow({
	asking,
	failed,
	name,
	place,
}: {
	readonly asking: readonly SessionId[];
	readonly failed: readonly SessionId[];
	readonly name: string;
	readonly place: WorkspaceId;
}) {
	const hold = useWorkspace(place, CHILDREN);
	const main = useCoordinator(place);
	const knowsMain = useKnowsCoordinator(place);
	const rows = hold.kind === "ready" ? hold.held.data.children.rows : undefined;
	const atWork = (rows ?? []).filter(isAtWork).map(({ workspace }) => sessionOf(workspace));
	const looks = workspaceLooks(place, name);
	const isThread = (session: SessionId) => session !== main;
	// Until the main chat is known it would be taken for a thread, and have a child for a moment.
	const kids = !knowsMain
		? undefined
		: kidsOf(looks, {
				asking: asking.filter(isThread),
				failed: failed.filter(isThread),
				atWork: atWork.filter(isThread),
			});
	// One that can't be looked into isn't called asleep.
	return <Rules rules={creatureRules(place, { looks, isAsleep: rows !== undefined && atWork.length === 0, kids })} />;
}

/** One row of `place` and its main chat, where it has one. `isCalling`: that chat needs the reader. */
function MainChat({ place, isCalling }: { readonly place: WorkspaceId; readonly isCalling: boolean }) {
	const main = useCoordinator(place);
	return main === undefined ? null : <Rules rules={mainChatRules(place, main, isCalling)} />;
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

/** What a list adds to the rows of its place. `topName`: its name, where the sidebar begins with it. */
function PlaceRows({
	asked,
	place,
	topName,
}: {
	readonly asked: AskedHold;
	readonly place: Place;
	readonly topName: string | undefined;
}) {
	const { t } = useMessages(messages);
	const words = useStandWords();
	const hold = usePartsWith(asked, place);
	const count = countOf(hold);
	// Where the questions can't be read, nothing is said rather than something wrong: the signs are Roam's own.
	const stands = [...(hold.kind === "ready" && typeof count === "number" ? hold.stands : [])];
	const main = hold.kind === "ready" ? hold.chief : undefined;
	const calling = stands.flatMap(([session, { calls }]) =>
		calls === undefined ? [] : [{ session, call: { words: words.call(calls), isBroken: calls === "failed" } }],
	);
	const thoseThat = (need: "asks" | "failed") =>
		stands.flatMap(([session, { calls }]) => (calls === need ? [session] : []));
	// Yellow comes first: it is the reader's turn, whatever else has failed.
	const isOnlyBroken = calling.length > 0 && calling.every(({ call }) => call.isBroken);
	return (
		<>
			{topName === undefined ? null : (
				<>
					<Contained>
						<WorkspaceRow
							asking={thoseThat("asks")}
							failed={thoseThat("failed")}
							name={topName}
							place={place.place}
						/>
					</Contained>
					<MainChat isCalling={calling.some(({ session }) => session === main)} place={place.place} />
				</>
			)}
			<Leads
				place={place.place}
				waiting={hold.kind === "ready" && typeof count === "number" ? firstWaiting(hold.board) : undefined}
			/>
			{calling.map(({ session, call }) => (
				<Rules key={session} rules={callRules(session, call)} />
			))}
			{typeof count !== "number" || count === 0 ? null : (
				<Rules rules={foldedRules(place.place, { words: t("needYou", count), isBroken: isOnlyBroken })} />
			)}
		</>
	);
}

/**
 * Applies `rules` to the page while it is mounted: a sheet of its own, as the page's policy refuses `<style>`. One for
 * each row, so that a change in one has only its own read again.
 */
/** Puts `rules` on the page while it is mounted. */
export function Rules({ rules }: { readonly rules: string }) {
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
