// Questions that are asked already but that the person can't act on yet: something has to happen first that isn't their
// doing, such as a print. Pure. Until its time such a question calls nobody. Then it is theirs, also where its agent said
// nothing: one look too many costs less than work that waits all night unseen.

import { type EpochMs, epochOf, invalid, type RequestId } from "@earendil-works/pi-roam/v1";
import type { Later } from "./contract.ts";

type Laters = readonly Later[];

/** `list` with `later` put off; one that was is put off anew. */
export function withLater(list: Laters, later: Later, now: number): Later[] {
	if (!isComing(later, now)) throw invalid("args", "your move: that time is past: leave the question as it is");
	return [...withoutLater(list, later.question), later];
}

/** `list` once `question` can be acted on, or is over. */
export function withoutLater(list: Laters, question: RequestId): Later[] {
	return list.filter((one) => one.question !== question);
}

/** Whether `later` still has to wait at `now`. */
export function isComing({ at }: Later, now: number): boolean {
	return now < at;
}

const WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/** The moment an agent wrote as `text`. */
export function momentOf(text: string): EpochMs {
	const at = WITH_ZONE.test(text) ? Date.parse(text) : Number.NaN;
	if (Number.isNaN(at)) throw invalid("args", `your move: write the time with its zone, as 2027-01-01T23:00Z`);
	return epochOf(at);
}
