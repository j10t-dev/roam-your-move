// The children of a workspace's creature: one for each thread that asks the person, has failed or is at work, smaller, in
// its colours and after its shape, with one thing of its own. One that asks holds its arm up, its face lit; one that failed is broken. Pure. A few are drawn and
// the rest are a number, so that a row stays one row however many run.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import {
	changed,
	coloursOf,
	INKS,
	type Ink,
	inksOf,
	keyOfLooks,
	LETTERS,
	type Letter,
	type Looks,
	variedOf,
} from "./creature.ts";
import type { Body, Broken, Small } from "./creature-bodies.ts";
import { type Cell, cellsOf, dotPaths } from "./dots.ts";
import { filmUrl, kept, Sheet } from "./film.ts";
import { dotAt, FILM_TICKS, isDown, isEyeLit, isShut, isWaved, smokeAt } from "./moves.ts";

/** How many are drawn at most. Where there are more, the number takes the last one's room. */
export const MOST_KIDS = 4;

/** A child's cells across and down. 2 CSS pixels to a cell. */
const CELLS = { wide: 8, tall: 7 } as const;
/** The rows below its feet: one to bob into, and its dots'. Above it stands the workspace's name. */
const BELOW = 3;
/** The squares between two boxes: a child's and its parent's, and two children's. */
const BESIDE_PARENT = 1;
const BETWEEN = 2;

/** The threads a workspace has children for. One that asks or has failed may be at work again: then it is what comes first here. */
export type KidThreads = {
	readonly asking: readonly SessionId[];
	readonly failed: readonly SessionId[];
	readonly atWork: readonly SessionId[];
};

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
 * See `Kids`; `undefined`: there are none. Those that ask stand first, then those that failed, as only a few are drawn, and each
 * kind in the order of its ids, so that none changes places for nothing.
 */
export function kidsOf(parent: Looks, { asking, failed, atWork }: KidThreads): Kids | undefined {
	const all = new Map<SessionId, How>();
	for (const [how, sessions] of [
		["asks", asking],
		["failed", failed],
		["works", atWork],
	] as const)
		for (const session of [...sessions].sort()) if (!all.has(session)) all.set(session, how);
	if (all.size === 0) return undefined;
	const shown = [...all].slice(0, all.size > MOST_KIDS ? MOST_KIDS - 1 : MOST_KIDS);
	const { rows, small } = parent.body;
	const between = BETWEEN + airFor(small.rows, small.rows);
	let wide = -between;
	const kids = shown.map(([session, how], turn): Kid => {
		const left = wide + between;
		const drawing = DRAW[how](parent.body, session);
		wide = left + drawing.up[0]!.length;
		return { session, how, turn, left, drawing };
	});
	return {
		away: (BESIDE_PARENT + airFor(rows, small.rows)) * 2,
		picture: (moves) => (moves ? filmOf : stillUrl)(parent, kids, wide),
		width: wide * 2,
		height: (CELLS.tall + BELOW) * 2,
		below: BELOW * 2,
		first: cellsOf(small.rows),
		more: all.size - shown.length,
	};
}

/** How a child's thread stands. */
type How = "asks" | "failed" | "works";

type Kid = {
	readonly session: SessionId;
	readonly how: How;
	/** Its place among them, so that no two move in step. */
	readonly turn: number;
	/** Its first column. */
	readonly left: number;
	readonly drawing: Drawing;
};

/** What a child looks like. */
type Drawing = {
	/** Its rows; `waved`: while its arm is over, where it waves. */
	readonly up: readonly string[];
	readonly waved?: readonly string[];
	/** What its face is drawn in, and its eyes. */
	readonly face: Ink;
	readonly eyes: readonly Cell[];
	readonly eyeInk: Ink;
	readonly smoke?: Cell | undefined;
};

const DRAW: Readonly<Record<How, (body: Body, session: SessionId) => Drawing>> = {
	works: (body, session) => ({ up: ownRows(body, session), face: "s", eyes: eyesOf(body.small), eyeInk: "light" }),
	// Its face is lit, and its eyes are dark.
	asks: (body, session) => {
		const own = ownRows(body, session);
		const [up, waved] = body.small.asks ?? [withArm(own, ARM.up), withArm(own, ARM.waved)];
		return { up, waved, face: "light", eyes: eyesOf(body.small), eyeInk: "s" };
	},
	failed: ({ small }) => {
		const { rows, eye, smoke } = small.broken ?? sunk(small);
		return { up: rows, face: "s", eyes: [eye], eyeInk: eye.ink, smoke };
	},
};

/** A child's own rows: its parent's small body, with what its thread has of its own. */
const ownRows = (body: Body, session: SessionId) => changed(body.small.rows, variedOf(body, session).small);

/** One that has failed, where nobody drew how its machine breaks: grey, lower by two rows, and it smokes. */
function sunk({ rows, eyes }: Small): Broken {
	const EMPTY = ".".repeat(CELLS.wide);
	// Without what stands on its head, and without a row below its face.
	const left = rows.slice(1).toSpliced(eyes.y + 1, 1);
	const grey = left.map((row) => row.replaceAll("m", "g").replaceAll("d", "G"));
	return { rows: [EMPTY, EMPTY, ...grey], eye: { x: eyes.left, y: eyes.y + 1.5, ink: "red" }, smoke: { x: 3, y: 1 } };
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

/** The squares of `rows` with what each is drawn in, where a face is drawn in `face`. */
function inked(rows: readonly string[], face: Ink): readonly (Cell & { readonly ink: Ink })[] {
	return (Object.keys(LETTERS) as Letter[]).flatMap((letter) =>
		cellsOf(rows, 0, 0, letter).map((cell) => ({ ...cell, ink: letter === "s" ? face : LETTERS[letter] })),
	);
}

/** All of a child, in the order it is drawn, at step `tick` of its film or `"still"`. */
function squaresAt({ drawing, turn }: Kid, tick: number | "still"): readonly (Cell & { readonly ink: Ink })[] {
	const { up, waved = up, face, eyes, eyeInk, smoke } = drawing;
	const puffs = smoke === undefined ? [] : smokeAt(smoke, tick === "still" ? 0 : tick + turn * 3);
	return [
		...puffs.map(({ x, y, isFaint }) => ({ x, y, ink: isFaint ? ("greyDeep" as const) : ("grey" as const) })),
		...inked(tick !== "still" && isWaved(turn, tick) ? waved : up, face),
		...eyes.map((eye) => ({ ...eye, ink: eyeInk })),
	];
}

/** The children standing still. */
function stillUrl(looks: Looks, kids: readonly Kid[], wide: number): string {
	const colours = coloursOf(looks.paint);
	const all = kids.map((kid) => {
		const shapes = [...Map.groupBy(squaresAt(kid, "still"), ({ ink }) => ink)].map(
			([ink, cells]) =>
				`<path d="${cells.map(({ x, y }) => `M${x} ${y}h1v1h-1z`).join("")}" fill="${colours[ink]}"/>`,
		);
		return `<g class="kid" transform="translate(${kid.left})">${shapes.join("")}</g>`;
	});
	const tall = CELLS.tall + BELOW;
	return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} ${tall}" width="${wide * 6}" height="${tall * 6}" shape-rendering="crispEdges">${all.join("")}</svg>`)}`;
}

/** See `makeFilm`. */
function filmOf(looks: Looks, kids: readonly Kid[], wide: number): string {
	const who = kids.map(({ session, how }) => `${session} ${how}`).join(" ");
	return kept(`${keyOfLooks(looks)} ${who}`, () => makeFilm(looks, kids, wide));
}

/**
 * The children as a film. One at work bobs and blinks, and a dot jumps under its feet; one that asks stands still, blinks,
 * and waves now and then; of one that failed only its eye flickers, and its smoke rises.
 */
function makeFilm(looks: Looks, kids: readonly Kid[], wide: number): string {
	const tall = CELLS.tall + BELOW;
	const under = ({ x, y }: Cell) => x >= 0 && x < wide && y > CELLS.tall && y < tall;
	const all = kids.map((kid) => {
		const own = cellsOf(looks.body.small.rows, kid.left);
		const [dot] = kid.how === "works" ? dotPaths({ own, others: [], isFree: under }, 11 + kid.turn * 3, 1) : [];
		return { kid, dot };
	});
	return filmUrl(FILM_TICKS, inksOf(looks.paint), (tick) => {
		// Two points to a square, as their eyes stand between two rows.
		const sheet = new Sheet(wide * 2, tall * 2);
		const put = (x: number, y: number, ink: Ink) => sheet.fill(x * 2, y * 2, 2, 2, INKS[ink]);
		for (const { kid, dot } of all) {
			const { how, turn, left, drawing } = kid;
			const down = how === "works" && isDown(turn, tick) ? 1 : 0;
			const sees = how === "failed" ? isEyeLit(turn, tick) : !isShut(turn + 1, tick);
			const shown = sees ? kid : { ...kid, drawing: { ...drawing, eyes: [] } };
			for (const { x, y, ink } of squaresAt(shown, tick)) put(left + x, down + y, ink);
			if (dot !== undefined) {
				const { x, y } = dotAt(dot, tick);
				put(x, y, "m");
			}
		}
		return sheet;
	});
}

/** Square, with dark above and below, as its parent's are. */
function eyesOf({ eyes: { left, right, y } }: Small): readonly Cell[] {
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
