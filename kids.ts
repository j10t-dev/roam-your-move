// The children of a workspace's creature: one for each thread at work, smaller, in its colours and after its shape,
// with one thing of its own. Pure. A few are drawn and the rest are a number, so that a row stays one row however many run.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { type Looks, randomOf } from "./creature.ts";
import { SCREEN } from "./creature-paint.ts";
import { type Cell, cellsOf, dotsOf } from "./dots.ts";

/** How many are drawn at most. Where there are more, the number takes the last one's room. */
export const MOST_KIDS = 4;

/** A child's cells across and down. 2 CSS pixels to a cell. */
const CELLS = { wide: 8, tall: 7 } as const;
/** The rows below its feet: one to bob into, and its dots'. Above it stands the workspace's name. */
const BELOW = 3;
/** The squares between two boxes: a child's and its parent's, and two children's. */
const BESIDE_PARENT = 1;
const BETWEEN = 2;

/** The children of a creature for the threads `atWork`. */
export type Kids = {
	/** As an address. */
	readonly picture: (moves: boolean) => string;
	/** In CSS pixels. */
	readonly width: number;
	readonly height: number;
	/** How much of its height is below their feet. */
	readonly below: number;
	/** The first one's squares, from its picture's upper left. */
	readonly first: readonly Cell[];
	/** How far the first one stands from its parent's box, in CSS pixels. */
	readonly away: number;
	/** How many more there are. */
	readonly more: number;
};

/** See `Kids`; `undefined`: none at work. They stand in the order of their ids, so that none changes places. */
export function kidsOf(parent: Looks, atWork: readonly SessionId[]): Kids | undefined {
	if (atWork.length === 0) return undefined;
	const shown = [...atWork].sort().slice(0, atWork.length > MOST_KIDS ? MOST_KIDS - 1 : MOST_KIDS);
	const { rows, small } = parent.body;
	const step = CELLS.wide + BETWEEN + airFor(small.rows, small.rows);
	const wide = shown.length * step - (step - CELLS.wide);
	return {
		away: (BESIDE_PARENT + airFor(rows, small.rows)) * 2,
		picture: (moves) => `data:image/svg+xml,${encodeURIComponent(kidsSvg(parent, shown, { wide, step }, moves))}`,
		width: wide * 2,
		height: (CELLS.tall + BELOW) * 2,
		below: BELOW * 2,
		first: cellsOf(small.rows),
		more: atWork.length - shown.length,
	};
}

function kidsSvg(
	parent: Looks,
	kids: readonly SessionId[],
	{ wide, step }: { readonly wide: number; readonly step: number },
	moves: boolean,
): string {
	const all = kids.map((kid, n) => `<g transform="translate(${n * step})">${kidOf(parent, kid, n)}</g>`);
	const under = ({ x, y }: Cell) => x >= 0 && x < wide && y > CELLS.tall && y < CELLS.tall + BELOW;
	const dots = kids.map((_, n) =>
		dotsOf({ own: cellsOf(parent.body.small.rows, n * step), others: [], isFree: under }, parent.paint, 11 + n * 3),
	);
	return [
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} ${CELLS.tall + BELOW}" width="${wide * 6}" height="${(CELLS.tall + BELOW) * 6}" shape-rendering="crispEdges">`,
		moves
			? `<style>@keyframes bob{50%{transform:translateY(1px)}}.kid{animation:bob 1.4s steps(1) infinite}</style>`
			: "",
		...all,
		...(moves ? dots : []),
		"</svg>",
	].join("");
}

/**
 * One square more between `left` and `right`, which stand on one ground, where both fill their boxes: a printer beside a
 * printer looks closer than a crane beside a crane, whose own shape leaves air.
 */
function airFor(left: readonly string[], right: readonly string[]): 0 | 1 {
	const rows = Math.min(left.length, right.length);
	let empty = 0;
	for (let up = 1; up <= rows; up++)
		empty += /\.*$/.exec(left.at(-up)!)![0].length + /^\.*/.exec(right.at(-up)!)![0].length;
	return empty / rows < 1 ? 1 : 0;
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
