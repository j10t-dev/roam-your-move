// Which part of the list each thread stands in. Pure: the threads as the workspace lists them to the reader, and the
// questions the reader may answer. Every thread not settled stands in a part, so none can be missed: under its question, or
// else in the one of its state. One that asked and then failed stands in both.

import type { EpochMs, RequestId, SessionId } from "@earendil-works/pi-roam/v1";
import type { Step } from "./contract.ts";
import type { AskedAt } from "./to-chat.tsx";

/** A session of the workspace, as the reader sees it. */
export type Thread = {
	readonly session: SessionId;
	readonly name: string;
	/** When it was last written to, or last answered. */
	readonly touchedAt: EpochMs;
	/** When its present job began, as far as the page can tell. */
	readonly since: EpochMs;
	/** Its last step, where one was seen. */
	readonly step?: Step | undefined;
	readonly state: "failed" | "working" | "resting";
	readonly settled: boolean;
	/** Whether it has an answer the person hasn't read. */
	readonly unread: boolean;
	/** Whether its workspace's coordinator hears if it may have hung: then that is no move of the person's. */
	readonly isWatched: boolean;
	/** Why it failed, as Roam names it. */
	readonly reason?: string | undefined;
};

/** A question the reader may answer. */
export type Asked = {
	readonly request: RequestId;
	/** Who asks: a thread, or the coordinator itself; `undefined`: nothing with a chat the reader may open. */
	readonly session: SessionId | undefined;
	readonly asker: string;
	/** Its own message in that chat; `undefined`: none the reader can be brought to. */
	readonly message: AskedAt | undefined;
	readonly text: string;
	readonly at: EpochMs;
};

/** The list's parts. A thread that failed is the reader's move too. */
export type Parts = {
	readonly asked: readonly Asked[];
	readonly failed: readonly Thread[];
	/** What may have hung, and no coordinator hears of. */
	readonly long: readonly Thread[];
	readonly working: readonly Thread[];
	/** At rest and not settled, whether the reader looked at them or not. */
	readonly finished: readonly Thread[];
};

/** How long one job may take, and how long it may go without a step, before the list says that it may be stuck. */
export const LONG_MS = 90 * 60_000;
export const QUIET_MS = 30 * 60_000;

/** Whether `thread` is at one job for long at `now`, and took no step for a while. */
export function mayHaveHung({ state, since, step }: Thread, now: number): boolean {
	return state === "working" && now - since >= LONG_MS && (step === undefined || now - step.at >= QUIET_MS);
}

/** Sorts `threads` and `asked` at `now`: what waited longest first, what finished last first. */
export function partsOf(threads: readonly Thread[], asked: readonly Asked[], now: number): Parts {
	const asking = new Set(asked.map(({ session }) => session));
	const open = threads.filter(({ settled }) => !settled);
	const inState = (state: Thread["state"]) => open.filter((thread) => thread.state === state).sort(longestFirst);
	const notAsking = ({ session }: Thread) => !asking.has(session);
	const working = inState("working").filter(notAsking);
	const isLong = (thread: Thread) => !thread.isWatched && mayHaveHung(thread, now);
	return {
		asked: [...asked].sort((a, b) => a.at - b.at),
		failed: inState("failed"),
		long: working.filter(isLong),
		working: working.filter((thread) => !isLong(thread)),
		finished: inState("resting").filter(notAsking).reverse(),
	};
}

function longestFirst(a: Thread, b: Thread): number {
	return a.touchedAt - b.touchedAt;
}
