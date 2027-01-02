// Two loose dots beside a droid at work, which jump to a new place at each step: the droid hardly moves and still looks full
// of energy. An animator's trick from a friend of j10t's. Pure. They stay near, as what travels past distracts more, and
// take two or three steps a second, as they are in sight all day.

import type { Paint } from "./creature-paint.ts";

/** A square of a picture's grid. */
export type Cell = { readonly x: number; readonly y: number };

/** Where the dots of a droid may be. */
export type Room = {
	/** The squares the droid takes up. */
	readonly own: readonly Cell[];
	/** Those of its neighbours. */
	readonly others: readonly Cell[];
	readonly isFree: (cell: Cell) => boolean;
};

const STEP_SECONDS = 0.4;
/** Two lengths without a common part, so that the pair repeats only after 35 steps. */
const PLACES = [5, 7] as const;

/** The dots, drawn. `seed`: a number of the droid's own, so that no two droids' dots go alike. */
export function dotsOf(room: Room, paint: Paint, seed: number): string {
	const places = placesIn(room);
	if (places.length < 2) return "";
	const first = pathOf(places, seed, PLACES[0]);
	// Never beside one of the first's: two that meet look like one.
	const apart = places.filter((cell) => distance(cell, first) >= 2);
	const second = pathOf(apart.length < PLACES[1] ? places : apart, seed + 50, PLACES[1]);
	return [drawn(first, paint.main, `a${seed}`), drawn(second, paint.light, `b${seed}`)].join("");
}

/** The free squares two or three from the droid, and no nearer to any other. */
export function placesIn({ own, others, isFree }: Room): readonly Cell[] {
	const xs = own.map(({ x }) => x);
	const ys = own.map(({ y }) => y);
	const found: Cell[] = [];
	for (let y = Math.min(...ys) - FAR; y <= Math.max(...ys) + FAR; y++)
		for (let x = Math.min(...xs) - FAR; x <= Math.max(...xs) + FAR; x++) {
			const cell = { x, y };
			const away = distance(cell, own);
			if (away >= NEAR && away <= FAR && distance(cell, others) >= NEAR && isFree(cell)) found.push(cell);
		}
	return found;
}
const NEAR = 2;
const FAR = 3;

function distance({ x, y }: Cell, cells: readonly Cell[]): number {
	return Math.min(...cells.map((cell) => Math.max(Math.abs(cell.x - x), Math.abs(cell.y - y))));
}

/** As many of `places` as it is `long`, mixed by `seed`, each well away from the one before, the first from the last too. */
export function pathOf(places: readonly Cell[], seed: number, long: number): readonly Cell[] {
	const path: Cell[] = [];
	for (let step = 0; step < long; step++) {
		const before = path.at(-1);
		const rest = places.filter((cell) => !path.includes(cell));
		const choice = rest.length === 0 ? places : rest;
		const wellAway = choice.filter((cell) => jump(cell, before) > 3 && (step < long - 1 || jump(cell, path[0]) > 3));
		const from = wellAway.length === 0 ? choice : wellAway;
		path.push(from[mixed(seed * 31 + step) % from.length]!);
	}
	return path;
}

function jump(cell: Cell, other: Cell | undefined): number {
	return other === undefined ? Number.POSITIVE_INFINITY : Math.abs(cell.x - other.x) + Math.abs(cell.y - other.y);
}

/** A number that looks like chance and is the same each time. */
function mixed(seed: number): number {
	return (Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) >>> 7) % 9973;
}

function drawn(path: readonly Cell[], fill: string, name: string): string {
	const steps = path.map(
		({ x, y }, n) => `${((n / path.length) * 100).toFixed(2)}%{transform:translate(${x}px,${y}px)}`,
	);
	return `<style>@keyframes ${name}{${steps.join("")}}</style><rect width="1" height="1" fill="${fill}" style="animation:${name} ${(path.length * STEP_SECONDS).toFixed(1)}s steps(1) infinite"/>`;
}

/** The squares `rows` take up, `right` and `down` from the picture's first. */
export function cellsOf(rows: readonly string[], right = 0, down = 0): readonly Cell[] {
	return rows.flatMap((row, y) =>
		[...row].flatMap((part, x) => (part === "." ? [] : [{ x: x + right, y: y + down }])),
	);
}
