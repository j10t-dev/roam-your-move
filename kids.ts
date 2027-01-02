// The children of a workspace's creature: one for each thread at work, smaller, in its colours and after its shape,
// with one thing of its own. Pure. A few are drawn and the rest are a number, so that a row stays one row however many run.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { INKS, inksOf, keyOfLooks, type Looks, randomOf } from "./creature.ts";
import { SCREEN } from "./creature-paint.ts";
import { type Cell, cellsOf, dotPaths } from "./dots.ts";
import { filmUrl, kept, Sheet } from "./film.ts";
import { dotAt, FILM_TICKS, isDown, isShut } from "./moves.ts";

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
		picture: (moves) => (moves ? atWorkUrl : stillUrl)(parent, shown, { wide, step }),
		width: wide * 2,
		height: (CELLS.tall + BELOW) * 2,
		below: BELOW * 2,
		first: cellsOf(small.rows),
		more: atWork.length - shown.length,
	};
}

type Row = { readonly wide: number; readonly step: number };

/** The children standing still. */
function stillUrl(looks: Looks, kids: readonly SessionId[], { wide, step }: Row): string {
	const { paint } = looks;
	const fills = { m: paint.main, d: paint.deep, s: SCREEN };
	const all = kids.map((kid, n) => {
		const rows = rowsOf(looks, kid);
		const shapes = (["m", "d", "s"] as const).map(
			(ink) =>
				`<path d="${cellsOf(rows, 0, 0, ink)
					.map(({ x, y }) => `M${x} ${y}h1v1h-1z`)
					.join("")}" fill="${fills[ink]}"/>`,
		);
		const eyes = eyesOf(looks).map(({ x, y }) => `M${x} ${y}h1v1h-1z`);
		return `<g class="kid" transform="translate(${n * step})">${shapes.join("")}<path d="${eyes.join("")}" fill="${paint.light}"/></g>`;
	});
	const tall = CELLS.tall + BELOW;
	return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} ${tall}" width="${wide * 6}" height="${tall * 6}" shape-rendering="crispEdges">${all.join("")}</svg>`)}`;
}

/** See `atWorkFilm`. */
function atWorkUrl(looks: Looks, kids: readonly SessionId[], row: Row): string {
	return kept(`${keyOfLooks(looks)} ${kids.join(" ")} ${row.step}`, () => atWorkFilm(looks, kids, row));
}

/** The children at work, as a film: each bobs, blinks, and has one dot jumping under its feet. */
function atWorkFilm(looks: Looks, kids: readonly SessionId[], { wide, step }: Row): string {
	const tall = CELLS.tall + BELOW;
	const under = ({ x, y }: Cell) => x >= 0 && x < wide && y > CELLS.tall && y < tall;
	const all = kids.map((kid, n) => ({
		left: n * step,
		rows: rowsOf(looks, kid),
		dot: dotPaths({ own: cellsOf(looks.body.small.rows, n * step), others: [], isFree: under }, 11 + n * 3, 1)[0],
	}));
	return filmUrl(FILM_TICKS, inksOf(looks.paint), (tick) => {
		// Two points to a square, as their eyes stand between two rows.
		const sheet = new Sheet(wide * 2, tall * 2);
		const put = (x: number, y: number, ink: number) => sheet.fill(x * 2, y * 2, 2, 2, ink);
		for (const [n, { left, rows, dot }] of all.entries()) {
			const down = isDown(n, tick) ? 1 : 0;
			for (const ink of ["m", "d", "s"] as const)
				for (const { x, y } of cellsOf(rows, left, down, ink)) put(x, y, INKS[ink]);
			if (!isShut(n + 1, tick)) for (const { x, y } of eyesOf(looks)) put(left + x, down + y, INKS.light);
			if (dot !== undefined) {
				const { x, y } = dotAt(dot, tick);
				put(x, y, INKS.m);
			}
		}
		return sheet;
	});
}

/** A child's own rows: its parent's small body, with one of them as no other may have it. */
function rowsOf({ body: { small } }: Looks, kid: SessionId): readonly string[] {
	return small.rows.map((row, y) => (y === small.row ? small.varied[randomOf(kid) % small.varied.length]! : row));
}

/** Square, with dark above and below, as its parent's are. */
function eyesOf({ body: { small } }: Looks): readonly Cell[] {
	const { left, right, y } = small.eyes;
	return [left, right].map((x) => ({ x, y: y + 0.5 }));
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
