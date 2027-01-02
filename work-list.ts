// What happens to the work when a piece is added, changed, moved, removed or answered about. Each function answers the new
// list and leaves the given one as it was; a refusal is an error whose words say what to do.

import { type EpochMs, invalid, type RequestId, type SessionId } from "@earendil-works/pi-roam/v1";
import { type News, type Said, type Standing, WORK_MAX, type Work, type WorkChange } from "./contract.ts";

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

/** `list` once `question` is settled: `answer` the person's words, `undefined` where they gave none. */
export function afterAnswer(
	list: WorkList,
	{ question, answer }: { readonly question: RequestId; readonly answer: string | undefined },
	at: EpochMs,
): WorkList {
	return list.map((work) =>
		work.questions.includes(question)
			? { ...withoutQuestion(work, question), standing: afterVerdict(work.standing, answer, at) }
			: work,
	);
}

/** How many news are kept. */
const NEWS_MAX = 200;

/** `news` after an agent changed `before` to `after`: with what that finished. */
export function withNews(news: readonly News[], before: WorkList, after: WorkList, at: EpochMs): News[] {
	const isFinished = (one: Work | undefined) => one?.standing.kind === "in-use" || one?.standing.kind === "done";
	const finished = after.filter((one) => isFinished(one) && !isFinished(before.find(({ id }) => id === one.id)));
	const now = new Set(finished.map(({ id }) => id));
	return [...news.filter(({ work }) => !now.has(work)), ...finished.map(({ id }) => ({ work: id, at }))].slice(
		-NEWS_MAX,
	);
}

/** The first line of an answer, without what marked the choice as the agent's pick. */
export function choiceOf(answer: string): string {
	const [first = ""] = answer.trim().split("\n", 1);
	return first.replace(/\s*\(recommended\)$/i, "").slice(0, 200);
}

/** `list` with `said` as the last answer about its work. */
export function withSaid(list: readonly Said[], said: Said): Said[] {
	return [...list.filter(({ work }) => work !== said.work), said];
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
