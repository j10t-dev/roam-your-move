// Which part of the list each thread stands in. Pure: the threads as the workspace lists them to the reader, and the
// questions the reader may answer. Every thread not settled stands in a part, so none can be missed: under its question, or
// else in the one of its state. One that asked and then failed stands in both.

import type { EpochMs, RequestId, SessionId } from "@earendil-works/pi-roam/v1";
import type { AskedAt } from "./to-chat.tsx";

/** A session of the workspace, as the reader sees it. */
export type Thread = {
	readonly session: SessionId;
	readonly name: string;
	/** When it was last written to, or last answered. */
	readonly touchedAt: EpochMs;
	/** When its present job began, as far as the page can tell. */
	readonly since: EpochMs;
	readonly state: "failed" | "working" | "resting";
	/** Where it says it stands; `""`: it doesn't. */
	readonly line: string;
	readonly settled: boolean;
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
	/** At one job for so long that it may be stuck. */
	readonly long: readonly Thread[];
	readonly working: readonly Thread[];
	/** At rest and not settled, whether the reader looked at them or not. */
	readonly finished: readonly Thread[];
};

/** How long one job may take before the list says so. Roam can't tell a stuck job from a long one. */
export const LONG_MS = 90 * 60_000;

/** Sorts `threads` and `asked` at `now`: what waited longest first, what finished last first. */
export function partsOf(threads: readonly Thread[], asked: readonly Asked[], now: number): Parts {
	const asking = new Set(asked.map(({ session }) => session));
	const open = threads.filter(({ settled }) => !settled);
	const inState = (state: Thread["state"]) => open.filter((thread) => thread.state === state).sort(longestFirst);
	const notAsking = ({ session }: Thread) => !asking.has(session);
	const working = inState("working").filter(notAsking);
	const isLong = ({ since }: Thread) => now - since >= LONG_MS;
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

/** How much needs the reader: what the number beside the chat counts. */
export function needsYou({ asked, failed, long }: Parts): number {
	return asked.length + failed.length + long.length;
}
