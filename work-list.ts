// What happens to the work when a piece is added, changed, moved, removed or answered about. Each function answers the new
// list and leaves the given one as it was; a refusal is an error whose words say what to do.

import { type EpochMs, invalid, type RequestId, type SessionId } from "@earendil-works/pi-roam/v1";
import { type Said, type Size, type Standing, WORK_MAX, type Work, type WorkChange } from "./contract.ts";
import { isShort, purposeOf, SHORT_WORDS } from "./progress.ts";

type WorkList = readonly Work[];

/** Who changes the list: what they call done is theirs to say. */
export type Changer = Extract<Standing, { readonly kind: "done" }>["by"];

/** `list` with `change` made by `by` at `at`. New work goes after all that isn't done, unless it says where. */
export function withChange(list: WorkList, change: WorkChange, { by, at }: { by: Changer; at: EpochMs }): Work[] {
	const { id, title, before, after } = change;
	const old = list.find((work) => work.id === id);
	if (old === undefined) {
		if (title === undefined) throw refusal(`work "${id}" is new: give it a title, the name the person uses for it`);
		if (list.length >= WORK_MAX) throw refusal(`the list is full (${WORK_MAX}): remove work that is long done`);
	}
	if (change.size !== undefined && change.question === undefined)
		throw refusal("a size is of a question: give the question too, by the request id `ask` answered");
	// The person reads it under the name. Their own notes are theirs.
	if (by === "agent" && change.note !== undefined && !isShort(purposeOf(change.note)))
		throw refusal(
			`the first line of a note stands under the work's name: say there what the person gets from it, in at most ${SHORT_WORDS} words, without names of chats or plugins. Put the rest in the lines below`,
		);
	const work = changed(old ?? { id, title: title ?? id, note: "", standing: OPEN, chats: [], questions: [] }, change, {
		by,
		at,
	});
	const others = list
		.filter((other) => other !== old)
		.map((other) => (change.question === undefined ? other : withoutQuestion(other, change.question)));
	const place = (beside: string, offset: 0 | 1) =>
		beside === id ? list.indexOf(old ?? work) : indexOf(others, beside) + offset;
	const last = others.findLastIndex(({ standing }) => standing.kind !== "done");
	const index =
		before !== undefined
			? place(before, 0)
			: after !== undefined
				? place(after, 1)
				: old !== undefined
					? list.indexOf(old)
					: last + 1;
	return others.toSpliced(index, 0, work);
}

/** The work the coordinator was told of, with `id`, without what is no longer in `list`. */
export function withTold(told: readonly string[], id: string, list: WorkList): string[] {
	return [...told.filter((one) => one !== id && list.some((work) => work.id === one)), id];
}

/** What is kept about work by its id, with `value` for `id`, or nothing where that is `null`, and without what is no longer in `list`. */
export function withAbout<T>(
	kept: Readonly<Record<string, T>>,
	{ id, value }: { readonly id: string; readonly value: NoInfer<T> | null },
	list: WorkList,
): Record<string, T> {
	const others = Object.entries(kept).filter(([other]) => other !== id && list.some((work) => work.id === other));
	return Object.fromEntries(value === null ? others : [...others, [id, value]]);
}

/** The `sizes` of the questions that are still asked about work in `list`. */
export function sizesOfAsked(sizes: Readonly<Record<string, Size>>, list: WorkList): Record<string, Size> {
	const asked = new Set<string>(list.flatMap(({ questions }) => questions));
	return Object.fromEntries(Object.entries(sizes).filter(([question]) => asked.has(question)));
}

/** `list` without `id`. */
export function withoutWork(list: WorkList, id: string): Work[] {
	return list.toSpliced(indexOf(list, id), 1);
}

/** `list` with `question` on the one piece of work `session` still does; as it was where that is none or several. */
export function withQuestion(list: WorkList, session: SessionId, question: RequestId): WorkList {
	const doing = list.filter(({ chats, standing }) => standing.kind !== "done" && chats.includes(session));
	const [only] = doing;
	if (only === undefined || doing.length > 1) return list;
	return list.map((work) => (work === only ? { ...work, questions: [...work.questions, question] } : work));
}

/** An answer to `question`: the person's words, `undefined` where they gave none. */
type Answered = { readonly question: RequestId; readonly answer: string | undefined };

/** `list` once `question` is settled. */
export function afterAnswer(list: WorkList, answered: Answered, at: EpochMs): WorkList {
	return withVerdict(list, answered, at).map((work) => withoutQuestion(work, answered.question));
}

/** `list` with the standing an answer gives the work it is about, which still has the question. Safe to repeat. */
export function withVerdict(list: WorkList, { question, answer }: Answered, at: EpochMs): WorkList {
	return list.map((work) =>
		work.questions.includes(question) ? { ...work, standing: afterVerdict(work.standing, answer, at) } : work,
	);
}

/** `list` without `question` on the work `id`; other work it was given to meanwhile keeps it. */
export function withoutAsked(
	list: WorkList,
	{ id, question }: { readonly id: string; readonly question: RequestId },
): WorkList {
	return list.map((work) => (work.id === id ? withoutQuestion(work, question) : work));
}

/** The words of a question's answer; `undefined` for a result of another form. */
export function textOf(result: unknown): string | undefined {
	return typeof result === "object" && result !== null && "text" in result && typeof result.text === "string"
		? result.text
		: undefined;
}

/** The first line of an answer, without what marked the choice as the agent's pick. */
export function choiceOf(answer: string): string {
	const [first = ""] = answer.trim().split("\n", 1);
	return first.replace(/\s*\(recommended\)$/i, "").slice(0, 200);
}

/** `list` with `said` as the last answer about its work, unless a later one is there. */
export function withSaid(list: readonly Said[], said: Said): readonly Said[] {
	const last = list.find(({ work }) => work === said.work);
	return last !== undefined && last.at > said.at ? list : [...list.filter((one) => one !== last), said];
}

const OPEN: Standing = { kind: "open" };

function changed(
	work: Work,
	{ title, note, standing, waitsFor, chats, question }: WorkChange,
	{ by, at }: { readonly by: Changer; readonly at: EpochMs },
): Work {
	return {
		...work,
		...(title === undefined ? {} : { title }),
		...(note === undefined ? {} : { note }),
		...(chats === undefined ? {} : { chats: [...new Set(chats)] }),
		...(question === undefined ? {} : { questions: [...new Set([...work.questions, question])] }),
		...(standing === undefined ? {} : { standing: newStanding(work.standing, standing, { by, at }) }),
		...(waitsFor === undefined ? {} : { standing: { kind: "waiting", for: waitsFor } }),
	};
}

/** What `asked` makes of `now`. Work that is done stays done as it was: by whose word, and when. */
function newStanding(
	now: Standing,
	asked: NonNullable<WorkChange["standing"]>,
	{ by, at }: { readonly by: Changer; readonly at: EpochMs },
): Standing {
	if (asked !== "done") return { kind: asked };
	return now.kind === "done" ? now : { kind: "done", by, at };
}

/**
 * What the two answers of a "Try it" question make of work in use, as its choices begin. Work that isn't in use yet was
 * asked about for another reason, such as a drawing of it; and a longer first line is the person's own words.
 */
function afterVerdict(now: Standing, answer: string | undefined, at: EpochMs): Standing {
	if (now.kind !== "in-use" || answer === undefined) return now;
	const verdict = answer.split("\n", 1)[0]!.replaceAll("’", "'").trim();
	if (verdict === "It's good") return { kind: "done", by: "person", at };
	return verdict === "Something's not right" ? OPEN : now;
}

function withoutQuestion(work: Work, question: RequestId): Work {
	return work.questions.includes(question)
		? { ...work, questions: work.questions.filter((one) => one !== question) }
		: work;
}

function indexOf(list: WorkList, id: string): number {
	const index = list.findIndex((work) => work.id === id);
	if (index < 0) throw refusal(`there is no work "${id}"`);
	return index;
}

function refusal(why: string): Error {
	return invalid("args", `your move: ${why}`);
}
