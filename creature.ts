// The little creature of a workspace as a picture: who it is by body and colours, how it is by its eyes, its height and the
// loose squares round it. Pure. Asleep it has sunk, is faint and its eyes are shut. At work, lines of squares grow
// (writing), a light runs over them (reading), sparks fly (running) or two small rings stand there (helpers).

import type { SessionId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { BODIES, type Body, DESIGNS } from "./creature-bodies.ts";
import { COLOURS, type Paint, SCREEN } from "./creature-paint.ts";
import { type Cell, cellsOf, dotsOf } from "./dots.ts";

/** What a chat at work is doing. */
export const DOINGS = ["writing", "reading", "running", "helpers"] as const;
/** See `DOINGS`. */
export type Doing = (typeof DOINGS)[number];

/** A picture's cells across and down. */
export const CREATURE_CELLS = { wide: 20, tall: 14 } as const;
/** A creature's width and height in CSS pixels, 2 to a cell. */
export const CREATURE_SIZE = { width: 40, height: 28 } as const;

/** Who a creature is: its body and colours. */
export type Looks = { readonly body: Body; readonly paint: Paint };

/**
 * The picture of a chat of the workspace that `looks` are of, at work at `doing`: its workspace's creature, doing that.
 * As an address. `moves`: with its movements.
 */
export function childUrl(looks: Looks, doing: Doing, moves: boolean): string {
	const key = `${looks.body.rows.join("")} ${looks.paint.main} ${doing} ${moves}`;
	const made = URLS.get(key) ?? `data:image/svg+xml,${encodeURIComponent(childSvg(looks, doing, moves))}`;
	URLS.set(key, made);
	return made;
}
const URLS = new Map<string, string>();

/** A body's width and height in CSS pixels, with nothing round it. */
export const BODY_SIZE = { width: 24, height: 22 } as const;

/** The picture of a workspace's creature, as an address: still, with nothing round it, and `asleep` or not. */
export function bodyUrl(looks: Looks, asleep: boolean): string {
	const [wide, tall] = [BODY_SIZE.width / 2, BODY_SIZE.height / 2];
	// It stands one row above the foot of a chat's picture.
	const room = `0 ${CREATURE_CELLS.tall - 1 - tall} ${wide} ${tall}`;
	return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${room}" width="${wide * 6}" height="${tall * 6}" shape-rendering="crispEdges"><g${asleep ? ' opacity=".5"' : ""}>${figureOf(looks, asleep ? "asleep" : "awake").figure}</g></svg>`)}`;
}

/** How much wider, to its left and its right, and higher the picture of a droid with dots is, in CSS pixels. */
export const DOTS_ROOM = { left: 8, right: 4, above: 12 } as const;

/**
 * The same picture with two dots jumping about it (`dots.ts`), and room for them. `child`: the squares of the first one
 * beside it, by this picture's own.
 */
export function dottedUrl(looks: Looks, child: readonly Cell[]): string {
	const { rows } = looks.body;
	const top = CREATURE_CELLS.tall - 1 - rows.length;
	const { left, right, above } = DOTS_ROOM;
	const [x, wide] = [-left / 2, (left + BODY_SIZE.width + right) / 2];
	const tall = (above + BODY_SIZE.height) / 2;
	const y = CREATURE_CELLS.tall - 1 - tall;
	const isFree = (cell: Cell) => cell.x >= x && cell.x < x + wide && cell.y >= y && cell.y < CREATURE_CELLS.tall - 1;
	const dots = dotsOf({ own: cellsOf(rows, 0, top), others: child, isFree }, looks.paint, 1);
	return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${wide} ${tall}" width="${wide * 6}" height="${tall * 6}" shape-rendering="crispEdges">${figureOf(looks, "awake").figure}${dots}</svg>`)}`;
}

/** The looks of the workspace `place`: those drawn for it, by its `name`, else some by its id. */
export function workspaceLooks(place: WorkspaceId, name: string): Looks {
	return DESIGNS.find(({ word }) => name.toLowerCase().includes(word)) ?? looksOf(place);
}

/** The looks that come from an id: the same wherever and whenever it is drawn. */
export function looksOf(id: WorkspaceId): Looks {
	const random = randomOf(id);
	return {
		body: BODIES[random % BODIES.length]!,
		paint: COLOURS[Math.floor(random / BODIES.length) % COLOURS.length]!,
	};
}

/** A number that is `id`'s own. */
export function randomOf(id: SessionId | WorkspaceId): number {
	// The id's last digits are random, its first ones the time it was made. Agents name a work's chats, so one may be no id.
	return Number.parseInt(id.slice(-6), 16) || 0;
}

/** The creature itself, and the cells it takes up. */
function figureOf({ body, paint }: Looks, how: Doing | "awake" | "asleep") {
	const { rows, eyes, fold } = body;
	const sinks = how === "asleep";
	const atWork = how !== "asleep" && how !== "awake";
	const shown = sinks ? rows.filter((_, y) => y !== fold && y !== fold + 1) : rows;
	const top = CREATURE_CELLS.tall - 1 - shown.length;
	/** How far row `y` of the body is pushed right: it leans into its work, and its feet stay. */
	const shift = (y: number) => (atWork && y < shown.length - 4 ? 1 : 0);
	const cells = shown.flatMap((row, y) =>
		[...row].flatMap((part, x) => (part === "." ? [] : [{ x: x + shift(y), y: top + y, part }])),
	);
	const ofPart = (part: string) => squares(cells.filter((cell) => cell.part === part));
	const roomToLook = rows[eyes.y]![eyes.x + 6] === "s" ? 1 : 0;
	const eyeX = eyes.x + shift(0) + (atWork ? roomToLook : 0);
	const eyeY = top + eyes.y - (sinks && fold < eyes.y ? 2 : 0);
	const figure = [
		shape(ofPart("m"), paint.main),
		shape(ofPart("d"), paint.deep),
		shape(ofPart("s"), SCREEN),
		shape(eyesAt(eyeX, eyeY, sinks), paint.light),
	].join("");
	return { figure, taken: new Set(cells.map(({ x, y }) => keyOf(x, y))) };
}

/** See `childUrl`. */
export function childSvg(looks: Looks, doing: Doing, moves: boolean): string {
	const { figure, taken } = figureOf(looks, doing);
	const { wide, tall } = CREATURE_CELLS;
	return [
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} ${tall}" width="${wide * 6}" height="${tall * 6}" shape-rendering="crispEdges">`,
		moves ? `<style>${MOVEMENTS}</style>` : "",
		`<g class="body">${figure}</g>`,
		ROUND[doing](taken, looks.paint.main),
		"</svg>",
	].join("");
}

// Cells ---------------------------------------------------------------------------------------------------------------

const keyOf = (x: number, y: number) => y * 100 + x;

/** The outline of `cells`, each a square. */
function squares(cells: readonly Cell[]): string {
	return cells.map(({ x, y }) => `M${x} ${y}h1v1h-1z`).join("");
}

function shape(outline: string, fill: string, more = ""): string {
	return outline === "" ? "" : `<path d="${outline}" fill="${fill}"${more}/>`;
}

const box = (x: number, y: number, width: number, height: number) => `M${x} ${y}h${width}v${height}h-${width}z`;

function eyesAt(x: number, y: number, areShut: boolean): string {
	const eye = (at: number) => (areShut ? box(at, y + 1, 2, 1) : box(at, y, 2, 2));
	return eye(x) + eye(x + 4);
}

// The loose squares round it ----------------------------------------------------------------------------------------------

/** Lines to its right, as words on a page: their row, and how many squares. */
const LINES = [
	{ y: 3, many: 3 },
	{ y: 6, many: 2 },
	{ y: 9, many: 3 },
] as const;

/** The lines, each square `move`d in turn. */
function lines(move: string, fill: string): string {
	return LINES.flatMap(({ y, many }, line) =>
		Array.from({ length: many }, (_, n) =>
			shape(box(14 + n * 2, y, 1, 1), fill, ` class="${move}" style="animation-delay:${line * 0.8 + n * 0.2}s"`),
		),
	).join("");
}

/** What stands round a creature, given the cells it takes up itself and its colour. */
const ROUND: Readonly<Record<Doing, (taken: ReadonlySet<number>, main: string) => string>> = {
	writing: (_, main) => lines("grow", main),
	reading: (_, main) => lines("light", main),
	running: (taken, main) => {
		// Outside of it alone: in a gap of its own, as under a crane's arm, they would hide what it is.
		const columns = [...taken].map((key) => key % 100);
		const rows = [...taken].map((key) => Math.floor(key / 100));
		const isInside = ({ x, y }: Cell) =>
			x >= Math.min(...columns) && x <= Math.max(...columns) && y >= Math.min(...rows) && y <= Math.max(...rows);
		const loose = around(taken, 3).filter(
			(cell) => !isInside(cell) && (cell.x * 7 + cell.y * 5) % (cell.far + 1) === 0,
		);
		return [0, 1, 2]
			.map((turn) =>
				shape(
					squares(loose.filter(({ x, y }) => (x * 5 + y * 3) % 3 === turn)),
					main,
					` class="spark" opacity="${1 - turn * 0.3}" style="animation-delay:-${turn * 0.5}s"`,
				),
			)
			.join("");
	},
	// Two more, each a ring of squares.
	helpers: (_, main) =>
		[3, 9]
			.map((y, turn) =>
				shape(
					box(15, y, 3, 1) + box(15, y + 2, 3, 1) + box(15, y + 1, 1, 1) + box(17, y + 1, 1, 1),
					main,
					` class="spark" style="animation-delay:-${turn * 0.7}s"`,
				),
			)
			.join(""),
};

/** The free cells at most `most` from the creature, with how far each is. */
function around(taken: ReadonlySet<number>, most: number): readonly (Cell & { readonly far: number })[] {
	const found: (Cell & { far: number })[] = [];
	for (let y = 0; y < CREATURE_CELLS.tall; y++)
		for (let x = 0; x < CREATURE_CELLS.wide; x++) {
			if (taken.has(keyOf(x, y))) continue;
			const far = distance(taken, x, y, most);
			if (far <= most) found.push({ x, y, far });
		}
	return found;
}

/** From a cell to the nearest taken one, diagonals counting one; more than `most` where there is none that near. */
function distance(taken: ReadonlySet<number>, x: number, y: number, most: number): number {
	for (let far = 1; far <= most; far++)
		for (let dy = -far; dy <= far; dy++)
			for (let dx = -far; dx <= far; dx++) if (taken.has(keyOf(x + dx, y + dy))) return far;
	return most + 1;
}

/** Steps, as befits cells. */
const MOVEMENTS = [
	"@keyframes bob{50%{transform:translateY(1px)}}.body{animation:bob 1.4s steps(1) infinite}",
	"@keyframes grow{0%{opacity:0}2%,90%{opacity:1}100%{opacity:0}}.grow{animation:grow 3s steps(1) infinite both}",
	"@keyframes light{0%{opacity:1}14%{opacity:.35}}.light{opacity:.35;animation:light 2.4s steps(1) infinite}",
	"@keyframes spark{0%{opacity:1}40%{opacity:.4}70%{opacity:0}}.spark{animation:spark 1.5s steps(1) infinite}",
].join("");
