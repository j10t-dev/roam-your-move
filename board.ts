// Where each piece of work, each chat and each question stands on the list. Pure: the work as stored, and the parts
// `partsOf` makes of the chats and the questions. A piece of work takes its chats' place, under the name the person uses.
// Every chat that isn't settled and every piece of work is somewhere, so none can be missed.

import type { Later, Said, Work } from "./contract.ts";
import { isComing } from "./later.ts";
import { type Asked, type Parts, partsOf, type Thread } from "./threads.ts";

/** A question, and the work it is about. */
export type AskedAbout = {
	readonly asked: Asked;
	readonly work: Work | undefined;
	/** Until when it was put off, where its agent hasn't said since that it is ready. */
	readonly later: Later | undefined;
};

/** A question the person can't act on yet. */
export type Coming = AskedAbout & { readonly later: Later };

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
	/** Chats at something that isn't on the list as open work. */
	readonly others: readonly Thread[];
	readonly inUse: readonly Work[];
	readonly onHold: readonly Work[];
	/** Chats at rest that no row of work names. */
	readonly finished: readonly Thread[];
	/** Done work, the last done first. */
	readonly done: readonly Work[];
	/** How many pieces of work there are, the done ones too. */
	readonly total: number;
};

/** How far an answer and the job it began may seem apart. */
const AS_ONE_MS = 2 * 60_000;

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
	readonly said: readonly Said[];
};

/** The board at `now`. */
export function boardOf({ threads, asked, work, later, said }: BoardFacts, now: number): Board {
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
	const coming = asked
		.map(about)
		.filter((one): one is Coming => one.later !== undefined && isComing(one.later, now))
		.sort((a, b) => a.later.at - b.later.at);
	const isForLater = new Set(coming.map((one) => one.asked));
	const parts: Parts = partsOf(
		threads,
		asked.filter((one) => !isForLater.has(one)),
		now,
	);
	const questions = parts.asked.map(about);
	// Longest waiting first, as `partsOf` sorts them.
	const held = questions.filter(({ asked: { text } }) => isTry(text)).slice(TRIES_AT_ONCE);
	const asks = besideTheirWork(questions.filter((one) => !held.includes(one)));
	const troubled = (list: readonly Thread[]) => list.map((thread) => ({ thread, work: onlyWorkOf(thread.session) }));
	const failed = troubled(parts.failed);
	const long = troubled(parts.long);

	const above = new Set([...asks, ...coming, ...held, ...failed, ...long].map((one) => one.work));
	const below = toDo.filter((one) => !above.has(one));
	const atWork = new Map(parts.working.map((thread) => [thread.session, thread]));
	const going = below
		.map((one) => {
			const thread = one.chats.map((chat) => atWork.get(chat)).find((found) => found !== undefined);
			const answer = said.find((last) => last.work === one.id);
			// Its job began with the answer, as far as the page can tell.
			const isOnIt = thread !== undefined && answer !== undefined && answer.at >= thread.since - AS_ONE_MS;
			return { work: one, thread, said: isOnIt ? answer.words : undefined };
		})
		.filter(
			({ work: { standing }, said: answer }) =>
				standing.kind === "open" ||
				standing.kind === "waiting" ||
				(standing.kind === "in-use" && answer !== undefined),
		);
	const isGoing = new Set(going.map((one) => one.work));
	const shownAtWork = new Set(going.map(({ thread }) => thread));
	// A row of work names its chats; a question's or a failure's names only the one it is from.
	const named = new Set([...below.flatMap(({ chats }) => chats), ...coming.map((one) => one.asked.session)]);
	return {
		asked: asks,
		coming,
		held,
		failed,
		long,
		going,
		others: parts.working.filter((thread) => !shownAtWork.has(thread)),
		inUse: below.filter((one) => one.standing.kind === "in-use" && !isGoing.has(one)),
		onHold: below.filter(({ standing }) => standing.kind === "parked"),
		finished: parts.finished.filter(({ session }) => !named.has(session)),
		done: work.filter(({ standing }) => standing.kind === "done").sort((a, b) => doneAt(b) - doneAt(a)),
		total: work.length,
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

/** How much needs the person: what the number beside the chat counts. */
export function needsYou({ asked, failed, long }: Pick<Board, "asked" | "failed" | "long">): number {
	return asked.length + failed.length + long.length;
}
