// What an agent says of its work, as the list shows it. Pure.

/** A line an agent wrote of its work: what it is doing, and how far it has got where it began with that. */
export type Progress = { readonly line: string; readonly count: string | undefined };

/** Reads `line`, as "3 of 5: testing at phone size". */
export function progressOf(line: string): Progress {
	const [, count, rest = ""] = /^(\d+ of \d+)\b[\s:.,–-]*(.*)$/s.exec(line.trim()) ?? [];
	const words = (count === undefined ? line : rest).split("\n", 1)[0]!.trim();
	return { line: words === "" ? "" : words[0]!.toUpperCase() + words.slice(1), count };
}

/** How many words stand under a name. */
export const SHORT_WORDS = 8;

/** Whether `line` may stand under a name. */
export function isShort(line: string): boolean {
	return line.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length <= SHORT_WORDS;
}

/** What a piece of work is for, as its note says. */
export function purposeOf(note: string): string {
	return note.split("\n", 1)[0]!.trim();
}
