// The workspaces' creatures and the "!" in Roam's sidebar, as style rules over Roam's own rows. Pure. The rows are found by
// Roam's data attributes and stay as they are, so no row, link or menu can break; should Roam change those attributes, the
// sidebar is Roam's own again. A row stays one line with at most one sign at its end, and only a main chat's is higher.

import type { SessionId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { BODY_SIZE, bodyUrl, CREATURE_SIZE, creatureUrl, type Pose } from "./creature.ts";

/**
 * The rules for a workspace's row: its creature stands where Roam has its icon. `onlyFolded`: unfolded, it stands at the
 * main chat.
 */
export function creatureRules(place: WorkspaceId, onlyFolded: boolean): string {
	const row = `${rowOf(place)}${onlyFolded ? FOLDED : ""}`;
	// Roam's icon stands in the fold, or alone before the name.
	const lead = (then: string) =>
		`${row} > [data-coding-fold] > span:not([aria-hidden])${then},${row} > span:first-child${then}`;
	return [
		`${lead("")}{position:relative}`,
		`${lead(" > svg")}{visibility:hidden}`,
		// Wider than the icon: it ends where that does, so that the name stays where it is.
		`${lead("::before")}{content:"";position:absolute;inset-block-start:50%;inset-inline-end:0;translate:0 -50%;inline-size:${BODY_SIZE.width}px;block-size:${BODY_SIZE.height}px;background:url("${bodyUrl(place)}") center/contain no-repeat}`,
	].join("");
}

/**
 * The rules for the row of a workspace's main chat: first below the workspace whenever it was last active, with the
 * workspace's creature, larger than in any other row, in the place of its name.
 */
export function mainChatRules(chat: SessionId, place: WorkspaceId, pose: Pose): string {
	const row = rowOf(chat);
	const width = CREATURE_SIZE.width * MAIN_SCALE;
	const height = CREATURE_SIZE.height * MAIN_SCALE;
	// That it asks is said by the "!" alone, and at rest it is still the first one to talk to.
	const shown = pose === "asks" || pose === "resting" ? "finished" : pose;
	const picture = (moves: boolean) => `url("${creatureUrl(place, shown, moves)}")`;
	return [
		// Roam sorts chats by time, and a pin would take it out of its workspace. The Tab key still meets it where Roam has it.
		`[data-coding-rail] [data-coding-item="${chat}"]{order:-1}`,
		`${row}{grid-template-columns:${width}px minmax(0,1fr) fit-content(40%)}`,
		// With things shown, a session has a fold before its name.
		`${row}:has(> [data-coding-fold]){grid-template-columns:${width}px ${ICON} minmax(0,1fr) fit-content(40%)}`,
		`${row}::before{content:"";inline-size:${width}px;block-size:${height}px;background:${picture(false)} center/contain no-repeat}`,
		`@media (prefers-reduced-motion:no-preference){${row}::before{background-image:${picture(true)}}}`,
		// Left for a screen reader.
		`${row} [data-coding-row-name]{font-size:0;line-height:0}`,
	].join("");
}

const MAIN_SCALE = 1.5;

/** The rules for a workspace's row while it is folded and something in it needs the person, which is read out as `needs`. */
export function foldedRules(place: WorkspaceId, needs: string): string {
	const end = `${rowOf(place)}${FOLDED} > :last-child`;
	// With the ⋯ in it, as on a desktop.
	const cell = "> span:has(> span > [data-coding-more])";
	return [
		`${end}:not(:has(> span > span > [data-coding-more]))::before{${mark(needs)}}`,
		`${end} ${cell}::after{${mark(needs)}grid-area:1/1}`,
		`${end} ${cell} > :has(> [data-coding-more]){margin-inline-end:${ICON}}`,
	].join("");
}

/**
 * The rules for the row of a chat that needs the person, which is read out as `needs`: a "!" in the place of Roam's own
 * sign. It stays while the row is pointed at, where Roam's gives way to the ⋯.
 */
export function callRules(session: SessionId, needs: string): string {
	const sign = `${rowOf(session)} [data-coding-status]`;
	return [
		// A press on it is one on the row, which opens the chat.
		`${sign}{display:inline-flex;flex:none;opacity:1!important;pointer-events:none}`,
		`${sign} > *{display:none}`,
		`${sign}::after{${mark(needs)}}`,
		// As Roam does where it has a sign: the time makes room, and is still read out.
		`${sign} + *{position:absolute;inline-size:1px;block-size:1px;overflow:hidden;clip-path:inset(50%)}`,
		// The ⋯, beside it.
		`${sign} + * + *{margin-inline-end:${ICON}}`,
	].join("");
}

const FOLDED = ':has(> [data-coding-fold][aria-expanded="false"])';
const ICON = "var(--semantic-dimension-size-icon)";

/** A "!" of squares in the middle of Roam's column for signs. */
function mark(needs: string): string {
	const part = (place: string, height: number) =>
		`linear-gradient(var(--semantic-color-text-warning) 0 0) ${place}/4px ${height}px no-repeat`;
	// The second `content` says what it is read out as, where a browser knows how.
	return `content:"";content:"" / ${text(needs)};align-self:center;pointer-events:none;inline-size:${ICON};block-size:16px;forced-color-adjust:none;background:${part("top", 10)},${part("bottom", 4)};`;
}

/** The row of a chat or a place, by what Roam marks its link with. */
const rowOf = (id: string) => `[data-coding-rail] div:has(> [data-coding-row="${id}"])`;

/** `words` as a style sheet's text: whatever is in them, they can't end it. */
function text(words: string): string {
	const plain = [...words].filter((letter) => letter >= " " && letter !== "\u007f").join("");
	return `"${plain.slice(0, 160).replace(/["\\]/g, "\\$&")}"`;
}
