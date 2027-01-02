// How each piece of work stands now, for agents: what was decided about it, and for open work what its chats do. On the
// page `board.ts` says the same from what the page already holds.

import {
	type Ctx,
	epochNow,
	invalid,
	type PiRoamPrincipal,
	type Reference,
	type RequestId,
	type SessionId,
	sessionOf,
	type ThingId,
	ThingPlace,
	until,
	Workspace,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { RequestOutcomeOf } from "@earendil-works/pi-roam/v1/server";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { TRIES_AT_ONCE } from "./board.ts";
import type { Later, Shown, Snooze, Work, WorkNow, YourMoveId } from "./contract.ts";
import { isComing } from "./later.ts";
import { snoozeFor } from "./snooze.ts";
import { afterAnswer, textOf } from "./work-list.ts";

/** What a chat does, as far as its workspace's list says. */
export type ChatState = "failed" | "working" | "resting";

/** When the person is asked a question, as the list shows it. */
type Asks = "your turn" | "asked later" | "coming up";

/** When each of `questions` is asked. Of things to try a few at a time, longest waiting first: their ids are in order of time. */
export function asksOf(
	questions: readonly RequestId[],
	{ coming, tries }: { readonly coming: ReadonlySet<RequestId>; readonly tries: readonly RequestId[] },
): Asks | undefined {
	const held = new Set(
		tries
			.filter((question) => !coming.has(question))
			.sort()
			.slice(TRIES_AT_ONCE),
	);
	const asks = questions.map(
		(question): Asks => (coming.has(question) ? "coming up" : held.has(question) ? "asked later" : "your turn"),
	);
	return (["your turn", "asked later", "coming up"] as const).find((one) => asks.includes(one));
}

/** How `work` stands. `asks`: a question about it is open, and the person is asked it now, or will be. */
export function nowOf(
	{ standing, chats }: Pick<Work, "standing" | "chats">,
	{ asks, stateOf }: { readonly asks: Asks | undefined; readonly stateOf: (chat: SessionId) => ChatState | undefined },
): WorkNow["now"] {
	if (asks !== undefined) return asks;
	const states = chats.map(stateOf);
	switch (standing.kind) {
		case "done":
			return "done";
		case "parked":
			return "parked";
		case "waiting":
			return "waiting";
		case "open":
		case "in-use":
			if (states.includes("failed")) return "failed";
			if (states.includes("working")) return "being worked on";
			return standing.kind === "open" ? "nobody is on it" : "in use";
	}
}

/** All of `work`, the list `thing`'s, with how it stands. */
export async function lookAt(
	thing: YourMoveId,
	{
		work,
		later,
		tries,
		snoozes,
		madeFor,
	}: {
		readonly work: readonly Work[];
		readonly later: readonly Later[];
		readonly tries: readonly RequestId[];
		readonly snoozes: readonly Snooze[];
		readonly madeFor: Readonly<Record<string, WorkspaceId>>;
	},
	root: Ctx<PiRoamPrincipal>,
): Promise<WorkNow[]> {
	const now = epochNow();
	const coming = new Set(later.filter((one) => isComing(one, now)).map(({ question }) => question));
	// An agent can look as soon as a question closes, before the list's follower has written its verdict.
	const questions = [...new Set([...tries, ...work.flatMap((one) => one.questions)])];
	const outcomes = await Promise.all(
		questions.map(async (question) => ({ question, outcome: await outcomeOf(question, root) })),
	);
	const open = new Set<RequestId>();
	for (const { question, outcome } of outcomes) {
		if (outcome.kind === "open") open.add(question);
		else {
			const answer = outcome.kind === "resolved" ? textOf(outcome.result) : undefined;
			work = afterAnswer(work, { question, answer }, outcome.kind === "resolved" ? outcome.at : now);
		}
	}
	const openTries = tries.filter((question) => open.has(question));
	const states = await chatStates(await placeOf(thing, root), root);
	return work.map((stored) => {
		const workspace = madeFor[stored.id];
		const one = workspace === undefined ? stored : { ...stored, for: workspace };
		const asks = asksOf(one.questions, { coming, tries: openTries });
		const stands = nowOf(one, { asks, stateOf: (chat) => states.get(chat) });
		const snooze = [undefined, ...one.chats]
			.map((session) => snoozeFor({ work: one, session }, { snoozes, work }, now))
			.find((found) => found !== undefined);
		if (snooze === undefined) return { ...one, now: stands };
		const isQuiet = asks !== undefined || stands === "failed";
		return { ...one, now: isQuiet ? "snoozed" : stands, snoozedUntil: snooze.until };
	});
}

/** What each chat right below `place` does. */
export async function chatStates(
	place: WorkspaceId,
	root: Ctx<PiRoamPrincipal>,
): Promise<ReadonlyMap<SessionId, ChatState>> {
	const children = await (await root.get(Workspace, { workspace: place })).children.watch(root);
	try {
		return statesOf(children.value);
	} finally {
		await children.stop();
	}
}

/** The chats and workspaces right below a place, as Roam lists them. */
export type Chats = Reference<typeof Workspace>["children"]["value"];

/** What each of `chats` does. */
export function statesOf({ rows }: Chats): ReadonlyMap<SessionId, ChatState> {
	return new Map(
		rows.flatMap(({ workspace, presence }): [SessionId, ChatState][] => {
			if (presence.kind !== "present") return [];
			const { attention } = presence;
			return [[sessionOf(workspace), attention === "failed" || attention === "working" ? attention : "resting"]];
		}),
	);
}

/** Whether `question` still waits for an answer. */
export async function isOpen(question: RequestId, root: Ctx<PiRoamPrincipal>): Promise<boolean> {
	return (await outcomeOf(question, root)).kind === "open";
}

async function outcomeOf(
	question: RequestId,
	root: Ctx<PiRoamPrincipal>,
): Promise<Reference<typeof RequestOutcomeOf>["outcome"]["value"]> {
	const asked = await root.get(RequestOutcomeOf, { request: question });
	try {
		return await until(asked.outcome, () => true, root);
	} finally {
		asked.release();
	}
}

/** What a piece of work shows, with where that is. Refused where there is no such thing, or `root` ends before it is found. */
export async function shownAt(thing: ThingId, root: Ctx<PiRoamPrincipal>): Promise<Shown> {
	try {
		return { workspace: await placeOf(thing, root), thing };
	} catch {
		throw invalid("args", `your move: there is no "${thing}" to show: give the id of a widget you made`);
	}
}

/** Refuses what is no workspace, or a chat, also where `root` ends before it is found. */
export async function checkWorkspace(workspace: WorkspaceId, root: Ctx<PiRoamPrincipal>): Promise<void> {
	const info = await infoOf(workspace, root).catch(() => undefined);
	// Roam takes an empty id for the whole of it.
	if (info?.workspace !== workspace || info.kind === SessionWorkspace.name)
		throw invalid("args", `your move: "${workspace}" isn't a workspace: give the id of the one it is made for`);
}

async function infoOf(workspace: WorkspaceId, root: Ctx<PiRoamPrincipal>) {
	const held = await root.get(Workspace, { workspace });
	try {
		return await until(held.info, () => true, root);
	} finally {
		held.release();
	}
}

/** The workspace `thing` is in. */
export async function placeOf(thing: ThingId, root: Ctx<PiRoamPrincipal>): Promise<WorkspaceId> {
	const place = await root.get(ThingPlace, { thing });
	try {
		await until(place.state, ({ kind }) => kind === "live", root);
		return place.workspace.value;
	} finally {
		place.release();
	}
}
