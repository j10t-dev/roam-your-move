// How each chat of a place stands, for the sidebar and the list alike, so that the two never differ. Pure: from the board,
// whose order it follows, and what the chats at work were last seen doing.

import type { EpochMs, SessionId } from "@earendil-works/pi-roam/v1";
import type { Board } from "./board.ts";
import type { Doing, Pose } from "./creature.ts";
import type { Thread } from "./threads.ts";
import type { AskedAt } from "./to-chat.tsx";

/** How a chat stands. */
export type Stand = {
	readonly pose: Pose;
	/** Why it needs the person; `undefined`: it doesn't. */
	readonly calls: "asks" | "failed" | "long" | undefined;
	/** What to say under its name; `undefined`: its name is enough. */
	readonly line: Line | undefined;
};

/** What is said of a chat, for the page to put in words. */
export type Line =
	| { readonly kind: "question"; readonly text: string }
	| { readonly kind: "failure"; readonly reason: string | undefined }
	/** At one job since then. */
	| { readonly kind: "long"; readonly since: EpochMs }
	/** `undefined`: at work, and nobody saw at what. */
	| { readonly kind: "doing"; readonly doing: Doing | undefined };

/** What `standsOf` goes by. */
export type StandFacts = {
	readonly board: Pick<Board, "asked" | "failed" | "long">;
	readonly threads: readonly Thread[];
	/** The coordinator's own chat. */
	readonly chief: Thread | undefined;
	readonly doings: Readonly<Record<SessionId, Doing>>;
};

/** How every chat stands. A question comes before a failure, as in the list. */
export function standsOf({ board, threads, chief, doings }: StandFacts): ReadonlyMap<SessionId, Stand> {
	const questions = new Map<SessionId, string>();
	for (const { asked } of board.asked)
		if (asked.session !== undefined && !questions.has(asked.session)) questions.set(asked.session, asked.text);
	const failed = new Set(board.failed.map(({ thread }) => thread.session));
	const long = new Set(board.long.map(({ thread }) => thread.session));
	const isAnyAtWork = threads.some(({ state, settled }) => state === "working" && !settled);

	const standOf = (thread: Thread): Stand => {
		const { session, state, reason, unread, settled } = thread;
		const question = questions.get(session);
		if (question !== undefined) return { pose: "asks", calls: "asks", line: { kind: "question", text: question } };
		if (failed.has(session)) return { pose: "failed", calls: "failed", line: { kind: "failure", reason } };
		if (state === "working") {
			const doing = doings[session];
			const isLong = long.has(session);
			return {
				// Sparks say no more than that it is at work.
				pose: doing ?? "running",
				calls: isLong ? "long" : undefined,
				line: isLong ? { kind: "long", since: thread.since } : { kind: "doing", doing },
			};
		}
		return { pose: unread && !settled ? "finished" : "resting", calls: undefined, line: undefined };
	};

	const stands = new Map(threads.map((thread) => [thread.session, standOf(thread)]));
	if (chief !== undefined) {
		const own = standOf(chief);
		// At rest itself while others work for it, it shows them.
		stands.set(chief.session, own.pose === "resting" && isAnyAtWork ? { ...own, pose: "helpers" } : own);
	}
	return stands;
}

/** The chat to go to first, and where in it: the question that waited longest, else a failure, else what may be stuck. */
export function firstWaiting({ asked, failed, long }: Pick<Board, "asked" | "failed" | "long">): Waiting | undefined {
	for (const { asked: one } of asked) if (one.session !== undefined) return { session: one.session, at: one.message };
	const trouble = failed[0] ?? long[0];
	return trouble && { session: trouble.thread.session, at: undefined };
}

/** A chat that waits for the person; `at`: its question, where it has one they can be brought to. */
export type Waiting = { readonly session: SessionId; readonly at: AskedAt | undefined };

/** How the creature of `chat` stands; one the person can't see into rests. */
export function poseIn(stands: ReadonlyMap<SessionId, Stand>, chat: SessionId | undefined): Pose {
	return (chat === undefined ? undefined : stands.get(chat)?.pose) ?? "resting";
}
