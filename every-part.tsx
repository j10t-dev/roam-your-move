// All lists the reader may see, each with the workspace it is from, put together in their own page. Nothing of one list goes
// into another or to an agent: each is held as it is, and only what is drawn from them stands together.

import { idOf, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { useSelection, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import type { ReactNode } from "react";
import { needsYou } from "./board.ts";
import { YourMoveKind, YourMoveLists } from "./contract.ts";
import type { Place } from "./place.ts";
import type { Asked } from "./threads.ts";
import { type AskedHold, useAsked } from "./use-asked.ts";
import { askedOf, type PartsHold, usePartsWith } from "./use-parts.ts";

/** A workspace's list. */
export type Part = Extract<PartsHold, { readonly kind: "ready" }> & { readonly at: Place };

/** Every list, in the order they were made. `stray`: questions from workspaces that have none. */
export type Every =
	| { readonly kind: "loading" | "none" }
	| {
			readonly kind: "ready";
			readonly parts: readonly Part[];
			readonly stray: readonly Asked[];
			/** What couldn't be read, or may be old. */
			readonly unread: readonly { readonly error: string; readonly retry: (() => void) | undefined }[];
	  };

type Children = (every: Every) => ReactNode;

const INFO = ["info"] as const;
const SCREEN = { screen: "j10t.your-move.everywhere" };

/** Draws `children` with every list, as seen from the workspace or chat `from`. */
export function EveryPartFrom({
	from,
	last,
	children,
}: {
	readonly from: WorkspaceId;
	/** The workspace below `from`, where the reader may not see that. */
	readonly last?: WorkspaceId;
	readonly children: Children;
}) {
	const here = useWorkspace(from, INFO);
	if (here.kind !== "ready")
		return here.kind === "loading" || last === undefined ? (
			children({ kind: here.kind === "loading" ? "loading" : "none" })
		) : (
			<EveryPart root={last}>{children}</EveryPart>
		);
	const { parent } = here.held.data.info;
	return parent === null ? (
		<EveryPart last={last} root={from}>
			{children}
		</EveryPart>
	) : (
		<EveryPartFrom from={parent} key={parent} last={from}>
			{children}
		</EveryPartFrom>
	);
}

/** Draws `children` with every list below `root`, or below `last` where the reader may not see what is in `root`. */
export function EveryPart({
	root,
	last,
	children,
}: {
	readonly root: WorkspaceId;
	readonly last?: WorkspaceId | undefined;
	readonly children: Children;
}) {
	const lists = useSelection(YourMoveLists, { workspace: root, ...SCREEN });
	const asked = useAsked();
	if (lists.kind === "unavailable" && last !== undefined) return <EveryPart root={last}>{children}</EveryPart>;
	if (lists.kind !== "ready") return children({ kind: lists.kind === "loading" ? "loading" : "none" });
	const places = lists.rows.flatMap(({ row, kind, parent }): Place[] => {
		const list = idOf(YourMoveKind, { thing: row, kind });
		return list === undefined ? [] : [{ place: parent, list }];
	});
	if (places.length === 0) return children({ kind: "none" });
	return (
		<Gather asked={asked} got={[]} places={places}>
			{children}
		</Gather>
	);
}

type Got = { readonly at: Place; readonly hold: PartsHold };

/** Holds the first of `places`, then the rest: a hook for each, however many there are. */
function Gather({
	places: [first, ...rest],
	asked,
	got,
	children,
}: {
	readonly places: readonly Place[];
	readonly asked: AskedHold;
	readonly got: readonly Got[];
	readonly children: Children;
}) {
	if (first === undefined) return children(everyOf(got, asked));
	return (
		<GatherOne asked={asked} at={first} got={got} key={first.list} rest={rest}>
			{children}
		</GatherOne>
	);
}

function GatherOne({
	at,
	rest,
	asked,
	got,
	children,
}: {
	readonly at: Place;
	readonly rest: readonly Place[];
	readonly asked: AskedHold;
	readonly got: readonly Got[];
	readonly children: Children;
}) {
	const hold = usePartsWith(asked, at);
	return (
		<Gather asked={asked} got={[...got, { at, hold }]} places={rest}>
			{children}
		</Gather>
	);
}

function everyOf(got: readonly Got[], { rows, error, retry }: AskedHold): Every {
	if (got.some(({ hold }) => hold.kind === "loading")) return { kind: "loading" };
	const ready = got.flatMap(({ at, hold }): Part[] => (hold.kind === "ready" ? [{ ...hold, at }] : []));
	// One that was added to a single chat holds nothing its workspace's own hasn't: agents use that one.
	const parts = ready.filter(({ at }) => !ready.some(({ names }) => names.has(at.place)));
	const failed = got.flatMap(({ hold }) => (hold.kind === "failed" ? [{ error: hold.error, retry: hold.retry }] : []));
	return {
		kind: "ready",
		parts,
		stray: (rows ?? [])
			.filter((view) => !parts.some(({ isHere }) => isHere(view)))
			.map((view) => askedOf(view, NO_NAMES)),
		// The questions are read once for all lists: what is wrong there is said once.
		unread: error === undefined ? failed : [{ error, retry }],
	};
}

const NO_NAMES: ReadonlyMap<WorkspaceId, string> = new Map();

/** How much needs the reader in all lists. */
export function countEvery(every: Every): number | "loading" | "unknown" {
	if (every.kind !== "ready") return every.kind === "loading" ? "loading" : 0;
	if (every.unread.length > 0) return "unknown";
	return every.parts.reduce((sum, { board }) => sum + needsYou(board), every.stray.length);
}
