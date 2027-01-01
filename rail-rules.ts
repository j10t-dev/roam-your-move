// The creatures, words and lines in Roam's sidebar, as style rules over Roam's own rows. Pure. The rows are found by
// Roam's data attributes and stay as they are, so no row, link or menu can break; should Roam change those attributes, the
// sidebar is Roam's own again.

import type { SessionId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CREATURE_SIZE, creatureUrl, type Pose } from "./creature.ts";

/** What a chat's row shows besides its name. */
export type RailStand = {
	readonly session: SessionId;
	readonly pose: Pose;
	/** The coordinator's own chat: its creature stands larger, in place of its name. */
	readonly isChief: boolean;
	/** At the row's end; `undefined`: Roam's own sign, or the time. */
	readonly word: { readonly text: string; readonly tone: "warning" | "negative" } | undefined;
	/** Under the name; where there is a word, it says what the person is needed for. */
	readonly line: string | undefined;
};

/** The rules for the row of a place while it is folded: what in it `needs` the person. */
export function foldedRules(place: WorkspaceId, needs: string): string {
	return `${rowOf(place)}:has(> [data-coding-fold][aria-expanded="false"]) > :last-child::before{content:${text(needs)};${WORD}color:var(--semantic-color-text-warning)}`;
}

/** The rules for one chat's row. */
export function chatRules({ session, pose, isChief, word, line }: RailStand): string {
	const row = rowOf(session);
	const sign = `${row} [data-coding-status]`;
	const scale = isChief ? CHIEF_SCALE : 1;
	const width = CREATURE_SIZE.width * scale;
	const height = CREATURE_SIZE.height * scale;
	// Roam's row is a grid of one line: a creature goes before it, and what is said of the chat under it, as wide as the
	// row. The chief's stands beside its creature, where its name would be.
	const under = line !== undefined && !isChief;
	const columns = (fold: string) =>
		`grid-template-columns:${width}px ${fold}minmax(0,1fr) fit-content(45%);min-block-size:max(2rem,${height + 4}px)`;
	return [
		`${row}{${columns("")}${under ? ";align-content:center;padding-block:5px;row-gap:0" : ""}}`,
		// With things shown, a session has a fold before its name.
		`${row}:has(> [data-coding-fold]){${columns("var(--semantic-dimension-size-icon) ")}}`,
		`${row}::before{content:"";grid-row:1/${under ? 3 : 2};inline-size:${width}px;block-size:${height}px;background:${picture(session, pose, false)} center/contain no-repeat}`,
		`@media (prefers-reduced-motion:no-preference){${row}::before{background-image:${picture(session, pose, true)}}}`,
		// Its name is left for a screen reader. Its line stands on the name's place, so each part is told its own.
		isChief
			? `${row} [data-coding-row-name]{font-size:0;line-height:0}${row} > [data-coding-row]{grid-area:1/-3}${row} > :last-child{grid-area:1/-2}`
			: "",
		line === undefined
			? ""
			: [
					`${row}::after{content:${text(line)};grid-area:${under ? "2/2/3/-1" : "1/-3/2/-2"};min-inline-size:0;overflow:hidden;text-overflow:ellipsis;${WORD}color:var(--semantic-color-text-${word === undefined ? "secondary" : "warning"})}`,
					under ? `${row}:has(> [data-coding-fold])::after{grid-column-start:3}` : "",
					// While the chat is renamed, the box for its name stands there.
					under ? "" : `${row}:has(> [data-coding-row][hidden])::after{content:none}`,
				].join(""),
		word === undefined
			? ""
			: [
					`${sign}{display:inline-flex;align-items:center;gap:6px}`,
					`${sign}::after{content:${text(word.text)};${WORD}color:var(--semantic-color-text-${word.tone})}`,
					// As Roam does where it has a sign: the time makes room, and is still read out.
					`${sign} + *{position:absolute;inline-size:1px;block-size:1px;overflow:hidden;clip-path:inset(50%)}`,
				].join(""),
	].join("");
}

const CHIEF_SCALE = 1.5;
/** As large as Roam's names, as it has to be read. */
const WORD = "white-space:nowrap;font:var(--semantic-typography-ui-secondary);";

/** The row of a chat or a place, by what Roam marks its link with. */
const rowOf = (id: string) => `[data-coding-rail] div:has(> [data-coding-row="${id}"])`;

const picture = (session: SessionId, pose: Pose, moves: boolean) => `url("${creatureUrl(session, pose, moves)}")`;

/** `words` as a style sheet's text: whatever is in them, they can't end it. */
function text(words: string): string {
	const plain = [...words].filter((letter) => letter >= " " && letter !== "\u007f").join("");
	return `"${plain.slice(0, 160).replace(/["\\]/g, "\\$&")}"`;
}
