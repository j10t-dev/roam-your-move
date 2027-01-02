// The workspaces' creatures and the "!" in Roam's sidebar, as style rules over Roam's own rows. Pure. The rows are found by
// Roam's data attributes and stay as they are, so no row, link or menu can break; should Roam change those attributes, the
// sidebar is Roam's own again. A row stays one line with at most one sign at its end, and only a main chat's is higher.

import type { SessionId, ThingId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { atWorkUrl, BODY_SIZE, bodyUrl, CREATURE_CELLS, DOTS_ROOM, type Looks } from "./creature.ts";
import type { Kids } from "./kids.ts";

/** A "!": yellow for the person's turn, red where something is broken. `words`: what it is read out as. */
export type Call = { readonly words: string; readonly isBroken: boolean };

/** How a workspace's row looks. */
export type RowLooks = {
	readonly looks: Looks;
	/** Nothing in it works. */
	readonly isAsleep: boolean;
	/** A child for each thread that asks, has failed or is at work, while the workspace is open; `undefined`: none. */
	readonly kids: Kids | undefined;
};

/**
 * The rules for a workspace's row: its creature before the name, where Roam has its icon, and Roam's arrow for folding
 * after it. The children stand at its feet, right beside it, under the name.
 */
export function creatureRules(place: WorkspaceId, { looks, isAsleep, kids }: RowLooks): string {
	const row = rowOf(place);
	const fold = `${row} > [data-coding-fold]`;
	return [
		`${row}{grid-template-columns:${ICON} minmax(0,max-content) ${ICON} minmax(max-content,1fr)}`,
		// Wider than the icon: it ends where that does, so that the name stays where it is.
		`${row}::before{content:"";justify-self:end;inline-size:${BODY_SIZE.width}px;block-size:${BODY_SIZE.height}px;background:url("${bodyUrl(looks, isAsleep ? "asleep" : "awake")}") center/contain no-repeat}`,
		`${fold}{order:1}${row} > :last-child{order:2;justify-self:end}`,
		`${fold} > span:not([aria-hidden]){display:none}${fold} > span[aria-hidden]{display:inline-flex}`,
		// At rest the arrow is only where something is unfolded, or where nothing can point at the row.
		`@media (hover:hover){${row}${FOLDED}:not(:hover):not(:has(:focus-visible)) > [data-coding-fold]{opacity:0}}`,
		// A heading among its chats, which may have the same name as another workspace.
		`${row} [data-coding-row-name]{color:var(--semantic-color-text-primary);font-weight:600}`,
		kids === undefined ? "" : kidsRules(place, { looks, isAsleep, kids }),
	].join("");
}

function kidsRules(place: WorkspaceId, { looks, isAsleep, kids }: RowLooks & { readonly kids: Kids }): string {
	const row = `${rowOf(place)}:not(${FOLDED})`;
	const more = kids.more === 0 ? "" : `+${kids.more}`;
	// Where the first child stands in its parent's grid, whose last row is the ground of both.
	const [right, down] = [(BODY_SIZE.width + kids.away) / 2, CREATURE_CELLS.tall - 1 - KID_TALL / 2];
	const beside = kids.first.map(({ x, y }) => ({ x: x + right, y: y + down }));
	// On both pages by Roam's own marks: `data-color-scheme` is there where the person chose one, else the device's counts.
	const atWorkInTheDark = `{background-image:var(${IN_THE_DARK})}`;
	const atWork = `${row}::before{${IN_THE_DARK}:url("${atWorkUrl(looks, beside, "dark")}");inline-size:${DOTS_ROOM.left + BODY_SIZE.width + DOTS_ROOM.right}px;block-size:${DOTS_ROOM.above + BODY_SIZE.height}px;margin-inline-end:-${DOTS_ROOM.right}px;image-rendering:pixelated;background-image:url("${atWorkUrl(looks, beside, "light")}")}[data-color-scheme="dark"] ${row}::before${atWorkInTheDark}@media (prefers-color-scheme:dark){:root:not([data-color-scheme]) ${row}::before${atWorkInTheDark}}`;
	return [
		// The main chat's row, which lies under it, is as high (`mainChatRules`).
		`[data-coding-rail] [data-coding-item="${place}"]{${HEIGHT}:${WITH_KIDS}px}`,
		`@media (width<48rem){[data-coding-rail] [data-coding-item="${place}"]{${HEIGHT}:${WITH_KIDS + 8}px}}`,
		`${row}{block-size:var(${HEIGHT})}`,
		// Its feet and theirs stand on one line.
		`${row}::before{align-self:end;margin-block-end:${FOOT}px}`,
		`${row} > :is([data-coding-row],[data-coding-fold],:has(> [data-coding-rename])){align-self:start;margin-block-start:${NAME_TOP}px}`,
		// Roam's button is higher than a line of text.
		`${row} > [data-coding-fold]{margin-block-start:${NAME_TOP - 2}px}`,
		// On a phone all rows are higher by 8.
		`@media (width<48rem){${row} > [data-coding-row]{margin-block-start:${NAME_TOP + 2}px}${row} > [data-coding-fold]{margin-block-start:${NAME_TOP + 2}px}}`,
		// Under the name: the row's own cell from there on is what its place is told from.
		`${row}::after{content:${text(more)};position:absolute;grid-column:2/-1;inset-inline-start:${kids.away - BEFORE_NAME}px;inset-block-end:${FOOT - kids.below}px;box-sizing:border-box;block-size:${kids.height}px;padding-inline-start:${kids.width + (more === "" ? 0 : 4)}px;pointer-events:none;white-space:nowrap;font:var(--semantic-typography-ui-tertiary);line-height:${KID_TALL}px;color:var(--semantic-color-text-secondary);background:url("${kids.picture(false)}") left top/${kids.width}px ${kids.height}px no-repeat}`,
		`@media (prefers-reduced-motion:no-preference){${isAsleep ? "" : atWork}${row}::after{image-rendering:pixelated;background-image:url("${kids.picture(true)}")}}`,
	].join("");
}

/**
 * The rules that make one row of a workspace and its `main` chat: the chat's own row lies under the workspace's with only its sign or time, and its highlight, to be seen. What is pressed is
 * the workspace's row (`useMainChatPress`).
 */
export function mainChatRules(place: WorkspaceId, main: SessionId, isCalling: boolean): string {
	const open = `${rowOf(place)}:not(${FOLDED})`;
	const item = `[data-coding-rail] [data-coding-item="${place}"]`;
	const chat = `${item} [data-coding-item="${main}"]`;
	const sign = `${chat} [data-coding-status]`;
	return [
		// It opens the chat now, and no longer Coordinator's own screen.
		`${rowOf(place)} > [data-coding-row] > :has([data-coding-opens-in]){display:none}`,
		`${item}{position:relative;isolation:isolate}`,
		`${chat}{position:absolute;inset-block-start:0;inset-inline:0;z-index:-1;pointer-events:none}`,
		`${chat} > :has(> [data-coding-row]){block-size:var(${HEIGHT},auto)}`,
		// Neither seen nor met a second time by the keyboard or a screen reader.
		`${chat} > :not(:has(> [data-coding-row])){display:none}`,
		`${chat} :is([data-coding-row],[data-coding-fold],[data-coding-more]){visibility:hidden}`,
		`${chat} > * > :last-child > :not(:has([data-coding-status])){visibility:hidden}`,
		// The ⋯ of the workspace's row takes the sign's place, as Roam's does, or stands beside the "!".
		isCalling
			? `${open} > :last-child > span > :has(> [data-coding-more]){margin-inline-end:${ICON}}`
			: `@media (hover:hover){${item}:has(> :hover > [data-coding-row="${place}"]) :is(${sign},${sign} + *){opacity:0}}`,
	].join("");
}

/** What an open workspace's row is high with children in it. Every other row is as high as Roam's. */
const WITH_KIDS = 46;
const HEIGHT = "--your-move-height";
/** The film of a workspace's droid at work for a dark page. */
const IN_THE_DARK = "--your-move-in-the-dark";
/** Where its name begins then: as far below the one above as all names are. */
const NAME_TOP = 6;
/** What is left below everyone's feet. */
const FOOT = 5;
/** From a creature's box to the name. */
const BEFORE_NAME = 8;
/** A child's own height. */
const KID_TALL = 14;

/** The rules for a workspace's row while it is folded and something in it needs the person. */
export function foldedRules(place: WorkspaceId, call: Call): string {
	const end = `${rowOf(place)}${FOLDED} > :last-child`;
	// With the ⋯ in it, as on a desktop.
	const cell = "> span:has(> span > [data-coding-more])";
	return [
		`${end}:not(:has(> span > span > [data-coding-more]))::before{${mark(call)}}`,
		`${end} ${cell}::after{${mark(call)}grid-area:1/1}`,
		`${end} ${cell} > :has(> [data-coding-more]){margin-inline-end:${ICON}}`,
	].join("");
}

/**
 * The rules for the row of a chat that needs the person: a "!" in the place of Roam's own
 * sign. It stays while the row is pointed at, where Roam's gives way to the ⋯.
 */
export function callRules(session: SessionId, call: Call): string {
	const sign = `${rowOf(session)} [data-coding-status]`;
	return [
		// A press on it is one on the row, which opens the chat.
		`${sign}{display:inline-flex;flex:none;opacity:1!important;pointer-events:none}`,
		`${sign} > *{display:none}`,
		`${sign}::after{${mark(call)}}`,
		// As Roam does where it has a sign: the time makes room, and is still read out.
		`${sign} + *{position:absolute;inline-size:1px;block-size:1px;overflow:hidden;clip-path:inset(50%)}`,
		// The ⋯, beside it.
		`${sign} + * + *{margin-inline-end:${ICON}}`,
	].join("");
}

const FOLDED = ':has(> [data-coding-fold][aria-expanded="false"])';
const ICON = "var(--semantic-dimension-size-icon)";

/** A "!" of squares in the middle of Roam's column for signs. */
function mark({ words, isBroken }: Call): string {
	const colour = `var(--semantic-color-text-${isBroken ? "negative" : "warning"})`;
	const part = (place: string, height: number) => `linear-gradient(${colour} 0 0) ${place}/4px ${height}px no-repeat`;
	// The second `content` says what it is read out as, where a browser knows how.
	return `content:"";content:"" / ${text(words)};align-self:center;pointer-events:none;inline-size:${ICON};block-size:16px;forced-color-adjust:none;background:${part("top", 10)},${part("bottom", 4)};`;
}

/** The row of a chat or a place, by what Roam marks its link with. */
/** The rules that take the row of `thing` out of the sidebar. */
export function hiddenRules(thing: ThingId): string {
	return `[data-coding-rail] div:has(> [data-coding-thing="${thing}"]){display:none}`;
}

const rowOf = (id: string) => `[data-coding-rail] div:has(> [data-coding-row="${id}"])`;

/** `words` as a style sheet's text: whatever is in them, they can't end it. */
function text(words: string): string {
	const plain = [...words].filter((letter) => letter >= " " && letter !== "\u007f").join("");
	return `"${plain.slice(0, 160).replace(/["\\]/g, "\\$&")}"`;
}
