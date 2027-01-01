// The children of a workspace's creature: one for each thread at work, smaller, in its colours and after its shape,
// with one thing of its own. Pure. A few are drawn and the rest are a number, so that a row stays one row however many run.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { type Looks, randomOf } from "./creature.ts";
import { SCREEN } from "./creature-paint.ts";

/** How many are drawn at most. Where there are more, the number takes the last one's room. */
export const MOST_KIDS = 4;

/** A child's cells across and down, with a row to bob into. 2 CSS pixels to a cell. */
const CELLS = { wide: 8, tall: 8 } as const;
const GAP = 2;

/** The children of a creature for the threads `atWork`. */
export type Kids = {
	/** As an address. */
	readonly picture: (moves: boolean) => string;
	/** In CSS pixels. */
	readonly width: number;
	readonly height: number;
	/** How many more there are. */
	readonly more: number;
};

/** See `Kids`; `undefined`: none at work. They stand in the order of their ids, so that none changes places. */
export function kidsOf(parent: Looks, atWork: readonly SessionId[]): Kids | undefined {
	if (atWork.length === 0) return undefined;
	const shown = [...atWork].sort().slice(0, atWork.length > MOST_KIDS ? MOST_KIDS - 1 : MOST_KIDS);
	const wide = shown.length * (CELLS.wide + GAP) - GAP;
	return {
		picture: (moves) => `data:image/svg+xml,${encodeURIComponent(kidsSvg(parent, shown, wide, moves))}`,
		width: wide * 2,
		height: CELLS.tall * 2,
		more: atWork.length - shown.length,
	};
}

function kidsSvg(parent: Looks, kids: readonly SessionId[], wide: number, moves: boolean): string {
	const all = kids.map((kid, n) => `<g transform="translate(${n * (CELLS.wide + GAP)})">${kidOf(parent, kid, n)}</g>`);
	return [
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} ${CELLS.tall}" width="${wide * 6}" height="${CELLS.tall * 6}" shape-rendering="crispEdges">`,
		moves
			? "<style>@keyframes bob{50%{transform:translateY(1px)}}.kid{animation:bob 1.4s steps(1) infinite}</style>"
			: "",
		...all,
		"</svg>",
	].join("");
}

/** One child. `turn`: when it bobs, so that they don't all go at once. */
function kidOf({ body: { small }, paint }: Looks, kid: SessionId, turn: number): string {
	const { rows, eyes, varied } = small;
	const cells = rows.map((row, y) => (y === small.row ? varied[randomOf(kid) % varied.length]! : row));
	const ofPart = (part: string) =>
		cells
			.flatMap((row, y) => [...row].flatMap((found, x) => (found === part ? [`M${x} ${y}h1v1h-1z`] : [])))
			.join("");
	return [
		`<g class="kid" style="animation-delay:${turn * -0.35}s">`,
		`<path d="${ofPart("m")}" fill="${paint.main}"/>`,
		`<path d="${ofPart("d")}" fill="${paint.deep}"/>`,
		`<path d="${ofPart("s")}" fill="${SCREEN}"/>`,
		`<path d="M${eyes.left} ${eyes.y}h1v2h-1zM${eyes.right} ${eyes.y}h1v2h-1z" fill="${paint.light}"/>`,
		"</g>",
	].join("");
}
