// How each piece of work stands now, for agents: what was decided about it, and for open work what its chats do. On the
// page `board.ts` says the same from what the page already holds.

import {
	type Ctx,
	epochNow,
	type PiRoamPrincipal,
	type RequestId,
	type SessionId,
	sessionOf,
	ThingPlace,
	until,
	Workspace,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { RequestOutcomeOf } from "@earendil-works/pi-roam/v1/server";
import type { Later, Work, WorkNow, YourMoveId } from "./contract.ts";
import { isComing } from "./later.ts";

/** What a chat does, as far as its workspace's list says. */
export type ChatState = "failed" | "working" | "resting";

/** How `work` stands. `asks`: a question about it is open, and the person can act on it or will later. */
export function nowOf(
	{ standing, chats }: Pick<Work, "standing" | "chats">,
	{
		asks,
		stateOf,
	}: { readonly asks: "now" | "later" | undefined; readonly stateOf: (chat: SessionId) => ChatState | undefined },
): WorkNow["now"] {
	if (asks !== undefined) return asks === "now" ? "your turn" : "coming up";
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
	{ work, later }: { readonly work: readonly Work[]; readonly later: readonly Later[] },
	root: Ctx<PiRoamPrincipal>,
): Promise<WorkNow[]> {
	const now = epochNow();
	const coming = new Set(later.filter((one) => isComing(one, now)).map(({ question }) => question));
	const states = await chatStates(await placeOf(thing, root), root);
	return Promise.all(
		work.map(async (one) => {
			const isOpenNow = await Promise.all(one.questions.map((question) => isOpen(question, root)));
			const open = one.questions.filter((_, at) => isOpenNow[at]);
			const asks = open.length === 0 ? undefined : open.every((question) => coming.has(question)) ? "later" : "now";
			return { ...one, now: nowOf(one, { asks, stateOf: (chat) => states.get(chat) }) };
		}),
	);
}

async function chatStates(place: WorkspaceId, root: Ctx<PiRoamPrincipal>): Promise<ReadonlyMap<SessionId, ChatState>> {
	const children = await (await root.get(Workspace, { workspace: place })).children.watch(root);
	try {
		return new Map(
			children.value.rows.flatMap(({ workspace, presence }): [SessionId, ChatState][] => {
				if (presence.kind !== "present") return [];
				const { attention } = presence;
				return [[sessionOf(workspace), attention === "failed" || attention === "working" ? attention : "resting"]];
			}),
		);
	} finally {
		await children.stop();
	}
}

/** Whether `question` still waits for an answer. */
export async function isOpen(question: RequestId, root: Ctx<PiRoamPrincipal>): Promise<boolean> {
	const asked = await root.get(RequestOutcomeOf, { request: question });
	try {
		return (await until(asked.outcome, () => true, root)).kind === "open";
	} finally {
		asked.release();
	}
}

async function placeOf(thing: YourMoveId, root: Ctx<PiRoamPrincipal>): Promise<WorkspaceId> {
	const place = await root.get(ThingPlace, { thing });
	try {
		await until(place.state, ({ kind }) => kind === "live", root);
		return place.workspace.value;
	} finally {
		place.release();
	}
}
