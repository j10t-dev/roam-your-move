// The children of a workspace's creature: one for each thread that asks the person or is at work, smaller, in its colours
// and after its shape, with one thing of its own. One that asks holds its arm up, its face lit. Pure. A few are drawn and
// the rest are a number, so that a row stays one row however many run.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { INKS, inksOf, keyOfLooks, type Looks, randomOf } from "./creature.ts";
import type { Small } from "./creature-bodies.ts";
import { type Cell, cellsOf, dotPaths } from "./dots.ts";
import { filmUrl, kept, Sheet } from "./film.ts";
import { dotAt, FILM_TICKS, isDown, isShut, isWaved } from "./moves.ts";

/** How many are drawn at most. Where there are more, the number takes the last one's room. */
export const MOST_KIDS = 4;

/** A child's cells across and down. 2 CSS pixels to a cell. */
const CELLS = { wide: 8, tall: 7 } as const;
/** The rows below its feet: one to bob into, and its dots'. Above it stands the workspace's name. */
const BELOW = 3;
/** The squares between two boxes: a child's and its parent's, and two children's. */
const BESIDE_PARENT = 1;
const BETWEEN = 2;

/** The threads a workspace has children for. One that asks may still be at work: then it asks. */
export type KidThreads = { readonly asking: readonly SessionId[]; readonly atWork: readonly SessionId[] };

/** The children of a creature. */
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

/**
 * See `Kids`; `undefined`: there are none. Those that ask stand first, as only a few are drawn, and each kind in the order
 * of its ids, so that none changes places for nothing.
 */
export function kidsOf(parent: Looks, { asking, atWork }: KidThreads): Kids | undefined {
	const all = [
		...[...asking].sort().map((session) => ({ session, asks: true })),
		...atWork
			.filter((session) => !asking.includes(session))
			.sort()
			.map((session) => ({ session, asks: false })),
	];
	if (all.length === 0) return undefined;
	const shown = all.slice(0, all.length > MOST_KIDS ? MOST_KIDS - 1 : MOST_KIDS);
	const { rows, small } = parent.body;
	const between = BETWEEN + airFor(small.rows, small.rows);
	let wide = -between;
	const kids = shown.map(({ session, asks }, turn): Kid => {
		const left = wide + between;
		const { up, waved } = rowsOf(small, session, asks);
		wide = left + up[0]!.length;
		return { session, asks, turn, left, up, waved };
	});
	return {
		away: (BESIDE_PARENT + airFor(rows, small.rows)) * 2,
		picture: (moves) => (moves ? filmOf : stillUrl)(parent, kids, wide),
		width: wide * 2,
		height: (CELLS.tall + BELOW) * 2,
		below: BELOW * 2,
		first: cellsOf(small.rows),
		more: all.length - shown.length,
	};
}

/** A child as it is drawn. */
type Kid = {
	readonly session: SessionId;
	readonly asks: boolean;
	/** Its place among them, so that no two move in step. */
	readonly turn: number;
	/** Its first column. */
	readonly left: number;
	/** Its rows; `waved`: while its arm is over, which only one that asks has. */
	readonly up: readonly string[];
	readonly waved: readonly string[];
};

/** A child's own rows: its parent's small body, with one of them as no other may have it, or with an arm up. */
function rowsOf(small: Small, session: SessionId, asks: boolean): Pick<Kid, "up" | "waved"> {
	if (asks && small.asks !== undefined) return { up: small.asks[0], waved: small.asks[1] };
	const own = small.rows.map((row, y) =>
		y === small.row ? small.varied[randomOf(session) % small.varied.length]! : row,
	);
	return asks ? { up: withArm(own, ARM.up), waved: withArm(own, ARM.waved) } : { up: own, waved: own };
}

/** An arm beside a child's right edge, from the lower half of its face to its full height: up, and waved over. */
const ARM = {
	up: ["..m", "..m", ".m.", "m..", "...", "...", "..."],
	waved: [".m.", ".m.", ".m.", "m..", "...", "...", "..."],
} as const;
const SHOULDER = 3;

/** `rows` with `arm` beside them. */
function withArm(rows: readonly string[], arm: readonly string[]): readonly string[] {
	// It begins at the body's own edge, wherever that is.
	const toArm = (row: string) => row.replace(/\.+$/, (gap) => "m".repeat(gap.length));
	return rows.map((row, y) => (y === SHOULDER ? toArm(row) : row) + arm[y]!);
}

/** What each part of a child is drawn in: the face of one that asks is lit, and its eyes are dark. */
const partsOf = ({ asks }: Kid) => ({ m: "m", d: "d", s: asks ? "light" : "s", eyes: asks ? "s" : "light" }) as const;

/** The children standing still. */
function stillUrl(looks: Looks, kids: readonly Kid[], wide: number): string {
	const { paint } = looks;
	const fills = { m: paint.main, d: paint.deep, s: paint.face, light: paint.light };
	const outline = (cells: readonly Cell[]) => cells.map(({ x, y }) => `M${x} ${y}h1v1h-1z`).join("");
	const all = kids.map((kid) => {
		const parts = partsOf(kid);
		const shapes = (["m", "d", "s"] as const).map(
			(ink) => `<path d="${outline(cellsOf(kid.up, 0, 0, ink))}" fill="${fills[parts[ink]]}"/>`,
		);
		return `<g class="kid" transform="translate(${kid.left})">${shapes.join("")}<path d="${outline(eyesOf(looks))}" fill="${fills[parts.eyes]}"/></g>`;
	});
	const tall = CELLS.tall + BELOW;
	return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} ${tall}" width="${wide * 6}" height="${tall * 6}" shape-rendering="crispEdges">${all.join("")}</svg>`)}`;
}

/** See `makeFilm`. */
function filmOf(looks: Looks, kids: readonly Kid[], wide: number): string {
	const who = kids.map(({ session, asks }) => `${session}${asks ? " asks" : ""}`).join(" ");
	return kept(`${keyOfLooks(looks)} ${who}`, () => makeFilm(looks, kids, wide));
}

/**
 * The children as a film: each blinks. One at work bobs, and a dot jumps under its feet; one that asks stands still with its
 * arm up, and waves it now and then.
 */
function makeFilm(looks: Looks, kids: readonly Kid[], wide: number): string {
	const tall = CELLS.tall + BELOW;
	const under = ({ x, y }: Cell) => x >= 0 && x < wide && y > CELLS.tall && y < tall;
	const all = kids.map((kid) => {
		const own = cellsOf(looks.body.small.rows, kid.left);
		const [dot] = kid.asks ? [] : dotPaths({ own, others: [], isFree: under }, 11 + kid.turn * 3, 1);
		return { kid, dot };
	});
	return filmUrl(FILM_TICKS, inksOf(looks.paint), (tick) => {
		// Two points to a square, as their eyes stand between two rows.
		const sheet = new Sheet(wide * 2, tall * 2);
		const put = (x: number, y: number, ink: keyof typeof INKS) => sheet.fill(x * 2, y * 2, 2, 2, INKS[ink]);
		for (const { kid, dot } of all) {
			const { asks, turn, left } = kid;
			const parts = partsOf(kid);
			const down = !asks && isDown(turn, tick) ? 1 : 0;
			const rows = isWaved(turn, tick) ? kid.waved : kid.up;
			for (const ink of ["m", "d", "s"] as const)
				for (const { x, y } of cellsOf(rows, left, down, ink)) put(x, y, parts[ink]);
			if (!isShut(turn + 1, tick)) for (const { x, y } of eyesOf(looks)) put(left + x, down + y, parts.eyes);
			if (dot !== undefined) {
				const { x, y } = dotAt(dot, tick);
				put(x, y, "m");
			}
		}
		return sheet;
	});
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
