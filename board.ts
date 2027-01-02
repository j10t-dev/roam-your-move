// Where each piece of work, each chat and each question stands on the list. Pure: the work as stored, and the parts
// `partsOf` makes of the chats and the questions. A piece of work takes its chats' place, under the name the person uses.
// Every chat that isn't settled and every piece of work is somewhere, so none can be missed.

import type { EpochMs } from "@earendil-works/pi-roam/v1";
import type { Later, News, Said, Snooze, SnoozeOf, Work } from "./contract.ts";
import { isComing } from "./later.ts";
import { keyOf, snoozeFor } from "./snooze.ts";
import { type Asked, type Parts, partsOf, type Thread } from "./threads.ts";

/** A question, and the work it is about. */
export type AskedAbout = {
	readonly asked: Asked;
	readonly work: Work | undefined;
	/** Until when it was put off, where its agent hasn't said since that it is ready. */
	readonly later: Later | undefined;
};

/** What doesn't call the person yet: a question that waits for something, or what they put off themselves. */
export type Coming = {
	readonly at: EpochMs;
	readonly work: Work | undefined;
	/** The question that waited longest; `undefined`: its chat failed. */
	readonly asked: AskedAbout | undefined;
	readonly thread: Thread | undefined;
	/** What has to be so first, or the snooze. */
	readonly until: string | SnoozeOf;
};

/** A chat that needs the person, and the work it does. */
export type Trouble = { readonly thread: Thread; readonly work: Work | undefined };

/** The list's parts, in the order they stand. */
export type Board = {
	readonly asked: readonly AskedAbout[];
	/** What they can't act on yet, soonest first. It calls nobody. */
	readonly coming: readonly Coming[];
	/** Things to try that wait their turn: agents ask without knowing of each other. Each is live, so stands with that. */
	readonly held: readonly AskedAbout[];
	readonly failed: readonly Trouble[];
	readonly long: readonly Trouble[];
	/**
	 * Open work, work that waits and what an answer set to work again, in their order, with the chat at it now; `undefined`:
	 * nobody is. `said`: what the person answered, while that chat is at work on it.
	 */
	readonly going: readonly {
		readonly work: Work;
		readonly thread: Thread | undefined;
		readonly said: string | undefined;
	}[];
	/** What agents finished since the reader looked, the first one first. It stands nowhere else until they have seen it. */
	readonly news: readonly { readonly work: Work; readonly at: EpochMs }[];
	/** Chats at something that isn't on the list as open work. */
	readonly others: readonly Thread[];
	readonly inUse: readonly Work[];
	readonly onHold: readonly Work[];
	/** Chats at rest that no row of work names. */
	readonly finished: readonly Thread[];
	/** Done work, the last done first. */
	readonly done: readonly Work[];
	/** How many pieces of work there are, and how many of them are done. */
	readonly total: number;
	readonly doneCount: number;
};

/** How far an answer and the job it began may seem apart. */
export const AS_ONE_MS = 2 * 60_000;

/** How many things to try are asked at once. */
export const TRIES_AT_ONCE = 3;

/** Whether a question is something to try. */
export function isTry(text: string): boolean {
	return /^try it\b/i.test(text);
}

/** What the board is made from. */
export type BoardFacts = {
	readonly threads: readonly Thread[];
	readonly asked: readonly Asked[];
	readonly work: readonly Work[];
	readonly later: readonly Later[];
	readonly snoozes: readonly Snooze[];
	readonly said: readonly Said[];
	readonly news: readonly News[];
	readonly seenUpTo: EpochMs;
};

/** The board at `now`. */
export function boardOf(
	{ threads, asked, work, later, snoozes, said, news, seenUpTo }: BoardFacts,
	now: number,
): Board {
	const toDo = work.filter(({ standing }) => standing.kind !== "done");
	const toDoIn = (chat: Thread["session"] | undefined) =>
		toDo.filter(({ chats }) => chats.some((one) => one === chat));
	/** The one piece of work `chat` does; none where it does several, as nobody knows which. */
	const onlyWorkOf = (chat: Thread["session"] | undefined) => {
		const [only, ...more] = toDoIn(chat);
		return more.length === 0 ? only : undefined;
	};
	const about = (one: Asked): AskedAbout => ({
		asked: one,
		// Where nobody said which, it is the one piece its chat still does: that would stand here twice otherwise.
		work: work.find(({ questions }) => questions.includes(one.request)) ?? onlyWorkOf(one.session),
		later: later.find(({ question }) => question === one.request),
	});
	const isSnoozed = ({ thread, work: of, asked: one }: Partial<Coming>) =>
		snoozeFor(
			{ work: of, session: one?.asked.session ?? thread?.session, request: one?.asked.request },
			{ snoozes, work },
			now,
		);
	const all = asked.map(about).sort((a, b) => a.asked.at - b.asked.at);
	const snoozedAsks = all.filter((one) => isSnoozed({ work: one.work, asked: one }) !== undefined);
	const forLater = all.filter(
		(one) => one.later !== undefined && isComing(one.later, now) && !snoozedAsks.includes(one),
	);
	const isQuiet = new Set([...snoozedAsks, ...forLater].map((one) => one.asked));
	const parts: Parts = partsOf(
		threads,
		asked.filter((one) => !isQuiet.has(one)),
		now,
	);
	const questions = parts.asked.map(about);
	// Longest waiting first, as `partsOf` sorts them.
	const held = questions.filter(({ asked: { text } }) => isTry(text)).slice(TRIES_AT_ONCE);
	const asks = besideTheirWork(questions.filter((one) => !held.includes(one)));
	const troubled = (list: readonly Thread[]) => list.map((thread) => ({ thread, work: onlyWorkOf(thread.session) }));
	const isHeard = (one: Trouble) => isSnoozed(one) === undefined;
	const failed = troubled(parts.failed).filter(isHeard);
	const long = troubled(parts.long).filter(isHeard);
	const snoozedLong = parts.long.filter((thread) => !long.some((one) => one.thread === thread));
	const snoozedFailed = troubled(parts.failed).filter((one) => !isHeard(one));
	// One row for each snooze, however much of it waits.
	const snoozed = new Map<string, Coming>();
	for (const one of [
		...snoozedAsks.map((asks) => ({ work: asks.work, asked: asks, thread: undefined })),
		...snoozedFailed.map((one) => ({ ...one, asked: undefined })),
	]) {
		const { of, until } = isSnoozed(one)!;
		if (!snoozed.has(keyOf(of))) snoozed.set(keyOf(of), { ...one, at: until, until: of });
	}
	const coming: readonly Coming[] = [
		...snoozed.values(),
		...forLater.map((one) => ({
			at: one.later!.at,
			work: one.work,
			asked: one,
			thread: undefined,
			until: one.later!.until,
		})),
	].sort((a, b) => a.at - b.at);

	const above = new Set([...asks, ...coming, ...held, ...failed, ...long].map((one) => one.work));
	const below = toDo.filter((one) => !above.has(one));
	const atWork = new Map([...parts.working, ...snoozedLong].map((thread) => [thread.session, thread]));
	// Nobody knows which of a chat's pieces it is at: the one it was answered about, else its first.
	const taken = new Set<Thread>();
	const answerTo = (one: Work, thread: Thread | undefined) => {
		const answer = said.find((last) => last.work === one.id);
		// Its job began with the answer, as far as the page can tell.
		return thread !== undefined && answer !== undefined && answer.at >= thread.since - AS_ONE_MS
			? answer.words
			: undefined;
	};
	const on = below.map((one) => {
		const thread = one.chats.map((chat) => atWork.get(chat)).find((found) => found !== undefined);
		return { work: one, thread, said: answerTo(one, thread) };
	});
	for (const { thread, said: answer } of on) if (thread !== undefined && answer !== undefined) taken.add(thread);
	const going = on
		.filter(
			({ work: { standing }, said: answer }) =>
				standing.kind === "open" ||
				standing.kind === "waiting" ||
				(standing.kind === "in-use" && answer !== undefined),
		)
		.map((one) => {
			if (one.thread === undefined || one.said !== undefined) return one;
			if (taken.has(one.thread)) return { ...one, thread: undefined };
			taken.add(one.thread);
			return one;
		});
	const isGoing = new Set(going.map((one) => one.work));
	const shownAtWork = new Set(going.map(({ thread }) => thread));
	// A row of work names its chats; a question's or a failure's names only the one it is from.
	const named = new Set([
		...below.flatMap(({ chats }) => chats),
		...coming.map((one) => one.asked?.asked.session ?? one.thread?.session),
	]);
	const fresh = news.flatMap(({ work: id, at }) => {
		const one = at > seenUpTo ? work.find((other) => other.id === id) : undefined;
		const isQuietNow = one !== undefined && !above.has(one) && !isGoing.has(one);
		return isQuietNow && (one.standing.kind === "in-use" || one.standing.kind === "done") ? [{ work: one, at }] : [];
	});
	const isNews = new Set(fresh.map((one) => one.work));
	return {
		asked: asks,
		news: fresh,
		coming,
		held,
		failed,
		long,
		going,
		others: [...parts.working, ...snoozedLong].filter((thread) => !shownAtWork.has(thread)),
		inUse: below.filter((one) => one.standing.kind === "in-use" && !isGoing.has(one) && !isNews.has(one)),
		onHold: below.filter(({ standing }) => standing.kind === "parked"),
		finished: parts.finished.filter(({ session }) => !named.has(session)),
		done: work
			.filter((one) => one.standing.kind === "done" && !isNews.has(one))
			.sort((a, b) => doneAt(b) - doneAt(a)),
		total: work.length,
		doneCount: work.filter(({ standing }) => standing.kind === "done").length,
	};
}

/** `asks` in their order, but those about one piece of work right after its first. */
function besideTheirWork(asks: readonly AskedAbout[]): readonly AskedAbout[] {
	const isSame = (one: AskedAbout, other: AskedAbout) => one.work !== undefined && one.work === other.work;
	const firstOf = (one: AskedAbout) => asks.findIndex((other) => other === one || isSame(one, other));
	return [...asks].sort((a, b) => firstOf(a) - firstOf(b));
}

function doneAt({ standing }: Work): number {
	return standing.kind === "done" ? standing.at : 0;
}

/** What a question wants, without the words that say it is something to try. */
export function needOf(text: string): string {
	const need = text.replace(/^try it\s*:?\s*/i, "");
	return need === "" ? text : need[0]!.toUpperCase() + need.slice(1);
}

/** The work that waits for `one`, by its id or its name. */
export function waitingFor({ id, title }: Work, work: readonly Work[]): readonly Work[] {
	const isIt = (what: string) => what === id || what.toLowerCase() === title.toLowerCase();
	return work.filter(({ standing }) => standing.kind === "waiting" && isIt(standing.for));
}

/** How much needs the person: what the number beside the chat counts. */
export function needsYou({ asked, failed, long }: Pick<Board, "asked" | "failed" | "long">): number {
	return asked.length + failed.length + long.length;
}
