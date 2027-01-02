// What the person put off themselves, as T3 Code has it: a piece of work, or a chat or a question that is about none. Pure.
// Until its time nothing of it calls them, also not what the same chat asks or runs into next, and no agent changes that.

import { type EpochMs, epochOf, invalid, type RequestId, type SessionId } from "@earendil-works/pi-roam/v1";
import type { Snooze, SnoozeOf, Work } from "./contract.ts";

/** What calls the person: the work it is about, its chat, its question, as far as each is known. */
export type Call = {
	readonly work: Work | undefined;
	readonly session: SessionId | undefined;
	readonly request?: RequestId;
};

/** What a snooze of `call` is of; `undefined`: of nothing that could call again. */
export function snoozeOfCall({ work, session, request }: Call): SnoozeOf | undefined {
	if (work !== undefined) return { kind: "work", id: work.id };
	if (session !== undefined) return { kind: "chat", session };
	return request === undefined ? undefined : { kind: "question", question: request };
}

/** The snooze at `now` that keeps `call` quiet. */
export function snoozeFor(
	call: Call,
	{ snoozes, work }: { readonly snoozes: readonly Snooze[]; readonly work: readonly Work[] },
	now: number,
): Snooze | undefined {
	return snoozes.find(({ of, until }) => now < until && isOf(call, of, work));
}

function isOf(call: Call, of: SnoozeOf, work: readonly Work[]): boolean {
	switch (of.kind) {
		case "question":
			return of.question === call.request;
		case "chat":
			return of.session === call.session;
		case "work":
			// Where its chat didn't say what this is about, it may be about that.
			return call.work === undefined
				? work.some(({ id, chats }) => id === of.id && chats.some((chat) => chat === call.session))
				: call.work.id === of.id;
	}
}

/** `list` with `snooze`, in place of one of the same, and without those that are over at `now`. */
export function withSnooze(list: readonly Snooze[], snooze: Snooze, now: number): Snooze[] {
	if (now >= snooze.until) throw invalid("args", "your move: that time is past");
	return [...withoutSnooze(list, snooze.of).filter(({ until }) => now < until), snooze];
}

/** `list` once `of` may call again. */
export function withoutSnooze(list: readonly Snooze[], of: SnoozeOf): Snooze[] {
	return list.filter((one) => keyOf(one.of) !== keyOf(of));
}

/** A text that is `of`'s alone. */
export function keyOf(of: SnoozeOf): string {
	switch (of.kind) {
		case "work":
			return `work ${of.id}`;
		case "chat":
			return `chat ${of.session}`;
		case "question":
			return `question ${of.question}`;
	}
}

/** The times to choose from, as T3 Code offers them. */
export type SnoozeTime = { readonly name: "hour" | "hours" | "evening" | "tomorrow" | "monday"; readonly at: EpochMs };

const HOUR = 60 * 60_000;
const MONDAY = 1;

/** See `SnoozeTime`: those that lie ahead at `now`, by the clock of whoever looks. */
export function snoozeTimes(now: number): readonly SnoozeTime[] {
	const at = (days: number, hour: number) => {
		const day = new Date(now);
		day.setDate(day.getDate() + days);
		return epochOf(day.setHours(hour, 0, 0, 0));
	};
	const toMonday = (MONDAY - new Date(now).getDay() + 7) % 7 || 7;
	const times: readonly SnoozeTime[] = [
		{ name: "hour", at: epochOf(now + HOUR) },
		{ name: "hours", at: epochOf(now + 3 * HOUR) },
		{ name: "evening", at: at(0, 18) },
		{ name: "tomorrow", at: at(1, 9) },
		...(toMonday === 1 ? [] : [{ name: "monday", at: at(toMonday, 9) } as const]),
	];
	return times.filter((time) => time.at > now);
}
