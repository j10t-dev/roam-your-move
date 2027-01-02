// What the list shows, held live: the place a chat's Your move was added to, that place's threads, what Coordinator
// says each is doing, and the reader's open questions from there.

import {
	type ChildRow,
	type Context,
	epochNow,
	idOf,
	MyMarks,
	type RequestView,
	type SessionId,
	sessionOf,
	type ThingListRow,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { type Access, useHeld, useThing, useThings, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { markOf, type RowStatus, reasonOf } from "@earendil-works/pi-roam/v1/web/sessions";
import { useMemo, useSyncExternalStore } from "react";
import { type Board, boardOf, needsYou } from "./board.ts";
import { type Shown, type Size, type Step, type Work, type YourMoveId, YourMoveKind } from "./contract.ts";
import { CoordinatorKind } from "./coordinator-contract/contract.ts";
import { type Looks, workspaceLooks } from "./creature.ts";
import { listAt, listFor, type Place, type SeenList } from "./place.ts";
import { isSettled, settle } from "./settled.ts";
import { type Stand, standsOf } from "./stands.ts";
import { type Asked, mayHaveHung, type Thread } from "./threads.ts";
import { askedAt } from "./to-chat.tsx";
import { type AskedHold, useAsked } from "./use-asked.ts";
import { WorkingSince } from "./working-since.ts";

/** Why there is no list to show, or the list. */
export type PartsHold =
	| { readonly kind: "loading" | "unavailable" }
	| { readonly kind: "failed"; readonly error: string; readonly retry?: () => void }
	| {
			readonly kind: "ready";
			readonly board: Board;
			/** How each chat stands, the coordinator's own among them. */
			readonly stands: ReadonlyMap<SessionId, Stand>;
			/** The workspace's creature. */
			readonly looks: Looks;
			/** The coordinator's own chat. */
			readonly chief: SessionId | undefined;
			/** The workspace's name. */
			readonly name: string;
			/** The places the reader gave its work in the queue over all workspaces. */
			readonly ranks: Readonly<Record<string, number>>;
			/** The work the coordinator was told of. */
			readonly told: readonly string[];
			/** What a piece of work shows once its row is opened, by its id. */
			readonly shows: Readonly<Record<string, Shown>>;
			/** The one workspace a piece of work is made for, by its id. */
			readonly madeFor: Readonly<Record<string, WorkspaceId>>;
			/** How much a question asks of the reader, by its id. */
			readonly sizes: Readonly<Record<string, Size>>;
			/** Whether a question is one of this list's. */
			readonly isHere: (view: RequestView) => boolean;
			/** All work, as it is stored. */
			readonly work: readonly Work[];
			/** The chats' names. */
			readonly names: ReadonlyMap<WorkspaceId, string>;
			/** What the reader changes the work with; `undefined` where they may only read. */
			readonly plan: Plan | undefined;
			/** Why the questions shown may be old. */
			readonly error: string | undefined;
			readonly retry: () => void;
			/** Puts a thread away for the reader. */
			readonly settle: ((thread: Thread, ctx: Context) => Promise<void>) | undefined;
	  };

/** The list as someone who may change the work holds it. */
export type Plan = Access<typeof YourMoveKind.contract, "plan">;

/** Where a chat's list is from. `off`: nobody added Your move at or above its workspace. */
export type PlaceHold =
	| { readonly kind: "off" }
	| { readonly kind: "loading" | "unavailable" }
	| { readonly kind: "failed"; readonly error: string }
	/** `instead`: it stands in for a list that doesn't count. */
	| ({ readonly kind: "ready"; readonly instead: boolean } & Place);

const IN_EFFECT = { kind: YourMoveKind } as const;
const COORDINATOR_HERE = { kind: CoordinatorKind, from: "here" } as const;
const PLACE = ["children", "info"] as const;
const INFO = ["info"] as const;
const SESSION = ["session"] as const;
const NO_READ = [] as const;
const LIST = ["work", "later", "ranks", "snoozes", "said", "told", "shows", "madeFor", "sizes", "doings"] as const;

/** The place whose threads the chat `session` lists: the nearest at or above its workspace with Your move. */
export function usePlace(session: SessionId): PlaceHold {
	const things = useThings(session, IN_EFFECT);
	return useMemo((): PlaceHold => {
		if (things.kind !== "ready") return things;
		const found = listFor(seenLists(things.rows));
		return found === undefined ? { kind: "off" } : { kind: "ready", ...found, instead: false };
	}, [things]);
}

/** The place whose threads the Your move `thing` lists, as seen from `workspace`. */
export function usePlaceOf(thing: YourMoveId, workspace: WorkspaceId): PlaceHold {
	const things = useThings(workspace, IN_EFFECT);
	const at = useWorkspace(workspace, INFO);
	return useMemo((): PlaceHold => {
		if (things.kind !== "ready") return things;
		if (at.kind !== "ready") return at;
		if (!things.rows.some((row) => row.thing === thing)) return { kind: "unavailable" };
		const isChat = at.held.data.info.kind === SessionWorkspace.name;
		const found = listAt(seenLists(things.rows), thing, { workspace, isChat });
		return found === undefined ? { kind: "off" } : { kind: "ready", ...found };
	}, [things, at, thing, workspace]);
}

function seenLists(rows: readonly ThingListRow[]): readonly SeenList[] {
	return rows.flatMap((row) => {
		const list = idOf(YourMoveKind, row);
		return list === undefined ? [] : [{ list, from: row.from }];
	});
}

/** When the threads' jobs began, for every list on this page. */
const workingSince = new WorkingSince();

/** The list of `place`. */
export function useParts(place: Place): PartsHold {
	return usePartsWith(useAsked(), place);
}

/** The list of `place`, given the reader's questions: for several places at once, which share one read of the Inbox. */
export function usePartsWith({ rows, error, retry }: AskedHold, { place, list }: Place): PartsHold {
	const held = useThing(YourMoveKind, place, list, LIST);
	const workspace = useWorkspace(place, PLACE);
	const coordinator = useCoordinatorHold(place);
	const marks = useHeld(MyMarks, {}, NO_READ);
	const myMarks = marks.kind === "ready" ? marks.held.plain : undefined;
	const now = useMinute();
	return useMemo((): PartsHold => {
		if (workspace.kind !== "ready") return workspace;
		if (held.kind !== "ready") return held;
		if (rows === undefined) return error === undefined ? { kind: "loading" } : { kind: "failed", error, retry };
		const { threads, chief, names } = threadsOf(
			workspace.held.data.children.rows,
			coordinator,
			held.held.data.doings,
		);
		const { work, later, snoozes, said } = held.held.data;
		const aboutWork = new Set(work.flatMap(({ questions }) => questions));
		const isHere = (view: RequestView) => {
			const from = view.conversation?.session ?? view.workspace;
			return from === place || names.has(from) || aboutWork.has(view.request);
		};
		// The coordinator at rest or at work is the chat itself: on the board only what it needs the person for is news.
		const isTrouble = chief !== undefined && (chief.state === "failed" || mayHaveHung(chief, now));
		const onBoard = isTrouble ? [...threads, chief] : threads;
		const board = boardOf(
			{
				threads: onBoard,
				asked: rows.filter(isHere).map((view) => askedOf(view, names)),
				work,
				later,
				snoozes,
				said,
			},
			now,
		);
		return {
			kind: "ready",
			board,
			stands: standsOf({ board, threads, chief }),
			looks: workspaceLooks(place, workspace.held.data.info.name),
			chief: chief?.session,
			name: workspace.held.data.info.name,
			ranks: held.held.data.ranks,
			told: held.held.data.told,
			shows: held.held.data.shows,
			madeFor: held.held.data.madeFor,
			sizes: held.held.data.sizes,
			isHere,
			names,
			work,
			plan: held.held.can.plan,
			error,
			retry,
			settle:
				myMarks &&
				(async ({ session, touchedAt, state }, ctx) => {
					await settle(myMarks, { session, upTo: touchedAt, failed: state === "failed" }, ctx);
					// For the coordinator's agent it is over too.
					await coordinator?.resolve?.(session, ctx);
				}),
		};
	}, [place, workspace, held, coordinator, rows, error, retry, myMarks, now]);
}

/** What the number beside a chat can say: a count, or that it isn't known. */
export function countOf(hold: PartsHold): number | "loading" | "unknown" {
	switch (hold.kind) {
		case "loading":
			return "loading";
		case "unavailable":
		case "failed":
			return "unknown";
		case "ready":
			return hold.error === undefined ? needsYou(hold.board) : "unknown";
	}
}

/** The sessions among a place's rows, the coordinator's apart, and every session's name. */
function threadsOf(
	rows: readonly ChildRow[],
	coordinator: CoordinatorHold | undefined,
	steps: Readonly<Record<SessionId, Step>>,
) {
	const names = new Map<WorkspaceId, string>();
	const threads: Thread[] = [];
	let chief: Thread | undefined;
	for (const { workspace, kind, name, presence } of rows) {
		if (kind !== SessionWorkspace.name || presence.kind !== "present") continue;
		names.set(workspace, name);
		const session = sessionOf(workspace);
		const state = stateOf(presence);
		const { touchedAt } = presence;
		const since = workingSince.seen({ session, working: state === "working", touchedAt }, epochNow());
		const thread: Thread = {
			session,
			name,
			touchedAt,
			since,
			step: steps[session],
			state,
			settled: isSettled(presence, touchedAt),
			unread: markOf(presence) === "unread",
			isWatched: coordinator !== undefined && session !== coordinator.session,
			reason: reasonOf(presence),
		};
		if (session === coordinator?.session) chief = thread;
		else threads.push(thread);
	}
	return { threads, chief, names };
}

/** A question as the list has it. */
export function askedOf(view: RequestView, names: ReadonlyMap<WorkspaceId, string>): Asked {
	// One that no chat shows, or whose chat the reader may not open now, is still asked at a place: a thread, often.
	const session = view.conversation?.session ?? (names.has(view.workspace) ? sessionOf(view.workspace) : undefined);
	return {
		request: view.request,
		session,
		asker: (session && names.get(session)) ?? view.asker,
		text: view.description.trim().split("\n", 1)[0]!,
		at: view.raisedAt,
		message: askedAt(view),
	};
}

/** Whether `row` is a chat at work. */
export function isAtWork({ kind, presence }: ChildRow): boolean {
	return kind === SessionWorkspace.name && presence.kind === "present" && stateOf(presence) === "working";
}

function stateOf(row: RowStatus): Thread["state"] {
	const mark = markOf(row);
	return mark === "failed" || mark === "working" ? mark : "resting";
}

/** The coordinator's own chat; `undefined` where `place` has none, or once Coordinator's contract has changed. */
export function useCoordinator(place: WorkspaceId): SessionId | undefined {
	return useCoordinatorHold(place)?.session;
}

/** Whether it is read by now which chat is the main one of `place`, or that it has none. */
export function useKnowsCoordinator(place: WorkspaceId): boolean {
	return useCoordinatorHold(place) !== NOT_READ_YET;
}

/** The coordinator of a place: its own chat, if it is known yet, and what marks a thread resolved for it, where the reader may. */
type CoordinatorHold = {
	readonly session: SessionId | undefined;
	readonly resolve: ((thread: SessionId, ctx: Context) => Promise<unknown>) | undefined;
};

/** Until it is read whether a place has one, nobody is called for what one would hear of. */
const NOT_READ_YET: CoordinatorHold = { session: undefined, resolve: undefined };

function useCoordinatorHold(place: WorkspaceId): CoordinatorHold | undefined {
	const things = useThings(place, COORDINATOR_HERE);
	const id =
		things.kind === "ready"
			? things.rows.map((row) => idOf(CoordinatorKind, row)).find((found) => found !== undefined)
			: undefined;
	const hold = useThing(CoordinatorKind, place, id, SESSION);
	return useMemo(() => {
		if (things.kind === "loading" || (id !== undefined && hold.kind === "loading")) return NOT_READ_YET;
		if (hold.kind !== "ready") return undefined;
		const mark = hold.held.can.mark;
		return {
			session: hold.held.data.session ?? undefined,
			resolve: mark && ((thread, ctx) => mark.setResolved({ thread, resolved: true }, ctx)),
		};
	}, [things.kind, id, hold]);
}

const MINUTE = 60_000;

/** The time to the minute, so that a job turns long while it is looked at. */
export function useMinute(): number {
	return useSyncExternalStore(everyMinute, thisMinute, thisMinute);
}

function everyMinute(changed: () => void): () => void {
	const timer = setInterval(changed, MINUTE);
	return () => clearInterval(timer);
}

function thisMinute(): number {
	return Math.floor(Date.now() / MINUTE) * MINUTE;
}
