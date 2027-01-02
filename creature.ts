// The little creature of a workspace as a picture: who it is by body and colours, how it is by its eyes, its height and the
// loose squares round it. Pure. Asleep it has sunk, is faint and its eyes are shut. At work, lines of squares grow
// (writing), a light runs over them (reading), sparks fly (running) or two small rings stand there (helpers).

import type { SessionId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { BODIES, type Body, type Changes, DESIGNS, type Varied } from "./creature-bodies.ts";
import { COLOURS, type Paint } from "./creature-paint.ts";
import { type Cell, cellsOf, dotPaths } from "./dots.ts";
import { filmUrl, kept, type Rgb, rgbOf, Sheet } from "./film.ts";
import { BOB_TICKS, dotAt, FILM_TICKS, isDown, isShut, looksAhead, partAt } from "./moves.ts";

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
/** A chat in the workspace that `looks` are of. */
export type ChatLooks = { readonly looks: Looks; readonly session: SessionId };

/**
 * The picture of `chat` at work at `doing`: its workspace's creature, doing that, with what it has of its own. As an address.
 * `moves`: with its movements.
 */
export function childUrl({ looks, session }: ChatLooks, doing: Doing, moves: boolean): string {
	const { body } = looks;
	const own = { ...looks, body: { ...body, rows: changed(body.rows, variedOf(body, session).large) } };
	// Those alike begin at different moments, as what moves in step looks lifeless.
	const turn = Math.floor(randomOf(session) / body.varied.length) % TURNS;
	const key = `${keyOfLooks(own)} ${doing}`;
	return moves
		? kept(`child ${key} ${turn}`, () => childFilm(own, doing, turn))
		: `data:image/svg+xml,${encodeURIComponent(childSvg(own, doing))}`;
}
const TURNS = 4;

/** What the droid of `session` has of its own, in the list and in the sidebar alike. */
export function variedOf({ varied }: Body, session: SessionId): Varied {
	return varied[randomOf(session) % varied.length]!;
}

/** `rows` with `changes`. */
export const changed = (rows: readonly string[], changes: Changes): readonly string[] =>
	rows.map((row, y) => changes[y] ?? row);

/**
 * A workspace's creature that waits for something above it, as an address: it looks up there, and at the reader now and
 * then. As large as `BODY_SIZE`. `moves`: with its movements.
 */
export function waitingUrl(looks: Looks, moves: boolean): string {
	return moves ? kept(`waits ${keyOfLooks(looks)}`, () => waitingFilm(looks)) : bodyUrl(looks, "waiting");
}

/** A body's width and height in CSS pixels, with nothing round it. */
export const BODY_SIZE = { width: 24, height: 22 } as const;
/** The first of its rows in a chat's picture, where it stands one row above the foot. */
const BODY_TOP = CREATURE_CELLS.tall - 1 - BODY_SIZE.height / 2;

/** The picture of a workspace's creature, as an address: still, with nothing round it. */
export function bodyUrl(looks: Looks, how: "awake" | "asleep" | "waiting"): string {
	const [wide, tall] = [BODY_SIZE.width / 2, BODY_SIZE.height / 2];
	const room = `0 ${BODY_TOP} ${wide} ${tall}`;
	return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${room}" width="${wide * 6}" height="${tall * 6}" shape-rendering="crispEdges"><g${how === "asleep" ? ' opacity=".5"' : ""}>${figureOf(looks, how).figure}</g></svg>`)}`;
}

/** How much wider, to its left and its right, and higher the picture of a droid with dots is, in CSS pixels. */
export const DOTS_ROOM = { left: 8, right: 4, above: 12 } as const;

/** What a droid is drawn in. `grey`, `greyDeep` and `red` are for one that has failed. */
export const coloursOf = ({ main, deep, face, light }: Paint) =>
	({ m: main, d: deep, s: face, light, grey: "#a9a9b1", greyDeep: "#74747c", red: "#f0544c" }) as const;
export type Ink = keyof ReturnType<typeof coloursOf>;
/** The numbers of these colours on a film's sheet. */
export const INKS = { m: 1, d: 2, s: 3, light: 4, grey: 5, greyDeep: 6, red: 7 } as const satisfies Record<Ink, number>;
/** The colours of a film of `paint`, by these numbers. */
export function inksOf(paint: Paint): readonly Rgb[] {
	const colours = coloursOf(paint);
	return (Object.keys(INKS) as Ink[]).map((ink) => rgbOf(colours[ink]));
}
/** Roam's two looks of a page. */
export type Page = "light" | "dark";
/** What the two dots about a droid at work are drawn in. A bright one is lost on a light page, and a deep one on a dark page. */
export const DOT_INKS = { light: ["m", "d"], dark: ["m", "light"] } as const satisfies Record<
	Page,
	readonly [Ink, Ink]
>;
/** What the letters of a body's rows are drawn in. */
export const LETTERS = { m: "m", d: "d", s: "s", l: "light", g: "grey", G: "greyDeep" } as const satisfies Record<
	string,
	Ink
>;
export type Letter = keyof typeof LETTERS;

/**
 * The same droid at work, as a film for `page`: it uses its own part and blinks (`moves.ts`), and two dots jump about it.
 * `child`: the squares of the first one beside it, by this picture's own.
 */
export function atWorkUrl(looks: Looks, child: readonly Cell[], page: Page): string {
	const beside = child.map(({ x, y }) => `${x},${y}`).join(" ");
	return kept(`${keyOfLooks(looks)} ${page} ${beside}`, () => atWorkFilm(looks, child, page));
}

/** What tells one droid's looks from another's. */
export const keyOfLooks = ({ body, paint }: Looks) => `${body.rows.join("")} ${paint.main}`;

function atWorkFilm({ body, paint }: Looks, child: readonly Cell[], page: Page): string {
	const { rows, eyes, part } = body;
	const { left, right, above } = DOTS_ROOM;
	const [wide, tall] = [(left + BODY_SIZE.width + right) / 2, (above + BODY_SIZE.height) / 2];
	// The film's own squares: the body stands on its last row.
	const [x, y] = [left / 2, tall - rows.length];
	const down = CREATURE_CELLS.tall - 1 - tall;
	const beside = child.map((cell) => ({ x: cell.x + x, y: cell.y - down }));
	const isFree = (cell: Cell) => cell.x >= 0 && cell.x < wide && cell.y >= 0 && cell.y < tall;
	const dots = dotPaths({ own: cellsOf(rows, x, y), others: beside, isFree }, 1);
	const cells = (["m", "d", "s"] as const).flatMap((ink) => cellsOf(rows, 0, 0, ink).map((cell) => ({ cell, ink })));
	const moving = cells.filter(({ cell, ink }) => part?.has(cell, ink));
	const still = cells.filter((one) => !moving.includes(one) || part?.leaves?.(one.cell));
	return filmUrl(FILM_TICKS, inksOf(paint), (tick) => {
		const sheet = new Sheet(wide, tall);
		for (const { cell, ink } of still) sheet.fill(x + cell.x, y + cell.y, 1, 1, INKS[ink]);
		// Shut, only an eye's lower row is left.
		const [lid, open] = isShut(0, tick) ? [1, 1] : [0, 2];
		for (const eye of [eyes.x, eyes.x + 4]) sheet.fill(x + eye, y + eyes.y + lid, 2, open, INKS.light);
		const at = partAt(part?.way ?? [], tick);
		for (const { cell, ink } of moving) sheet.fill(x + cell.x + at.x, y + cell.y + at.y, 1, 1, INKS[ink]);
		for (const [n, path] of dots.entries()) {
			const dot = dotAt(path, tick);
			sheet.fill(dot.x, dot.y, 1, 1, INKS[DOT_INKS[page][n]!]);
		}
		return sheet;
	});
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
function figureOf({ body, paint }: Looks, how: Doing | "awake" | "asleep" | "waiting") {
	const { rows, eyes, fold } = body;
	const sinks = how === "asleep";
	const atWork = how !== "asleep" && how !== "awake" && how !== "waiting";
	const shown = sinks ? rows.filter((_, y) => y !== fold && y !== fold + 1) : rows;
	const top = CREATURE_CELLS.tall - 1 - shown.length;
	/** How far row `y` of the body is pushed right: it leans into its work, and its feet stay. */
	const shift = (y: number) => (atWork && y < shown.length - 4 ? 1 : 0);
	const cells = shown.flatMap((row, y) =>
		[...row].flatMap((part, x) =>
			part === "." ? [] : [{ x: x + shift(y), y: top + y, ink: LETTERS[part as Letter] }],
		),
	);
	const roomToLook = rows[eyes.y]![eyes.x + 6] === "s" ? 1 : 0;
	const eyeX = eyes.x + shift(0) + (atWork ? roomToLook : 0);
	// One that waits looks up.
	const eyeY = top + eyes.y - (sinks && fold < eyes.y ? 2 : 0) - (how === "waiting" ? 1 : 0);
	// Shut, only an eye's lower row is left.
	const look = [eyeX, eyeX + 4].map((left) => ({ x: left, y: sinks ? eyeY + 1 : eyeY, wide: 2, tall: sinks ? 1 : 2 }));
	const colours = coloursOf(paint);
	const figure = [
		...(["m", "d", "s", "light"] as const).map((ink) =>
			shape(squares(cells.filter((cell) => cell.ink === ink)), colours[ink]),
		),
		shape(look.map(({ x, y, wide, tall }) => box(x, y, wide, tall)).join(""), paint.light),
	].join("");
	return { figure, cells, look };
}

/** See `childUrl`: standing still. */
export function childSvg(looks: Looks, doing: Doing): string {
	const { figure, cells } = figureOf(looks, doing);
	const { wide, tall } = CREATURE_CELLS;
	const marks = MARKS[doing](cells).map(({ cells: own, still }) =>
		shape(squares(own), looks.paint.main, ` opacity="${still}"`),
	);
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} ${tall}" width="${wide * 6}" height="${tall * 6}" shape-rendering="crispEdges">${figure}${marks.join("")}</svg>`;
}

/** See `childUrl`: at work, as a film that begins at `turn`. Its colours are a droid's, and its main one once more, faint. */
function childFilm(looks: Looks, doing: Doing, turn: number): string {
	const { cells, look } = figureOf(looks, doing);
	const marks = MARKS[doing](cells);
	const { wide, tall } = CREATURE_CELLS;
	const own = inksOf(looks.paint);
	const faint = own.length + 1;
	const long = BOB_TICKS * ROUND_TICKS[doing];
	return filmUrl(long, [...own, [...rgbOf(looks.paint.main), 90]], (step) => {
		const tick = (step + turn * 11) % long;
		const sheet = new Sheet(wide, tall);
		const down = isDown(0, tick) ? 1 : 0;
		// Behind it: it bobs, and they would cover its feet.
		for (const { cells: own, glow } of marks) {
			const light = glow(tick % ROUND_TICKS[doing]);
			if (light > 0) for (const { x, y } of own) sheet.fill(x, y, 1, 1, light === 1 ? INKS.m : faint);
		}
		for (const { x, y, ink } of cells) sheet.fill(x, y + down, 1, 1, INKS[ink]);
		for (const eye of look) sheet.fill(eye.x, eye.y + down, eye.wide, eye.tall, INKS.light);
		return sheet;
	});
}

/** See `waitingUrl`. */
function waitingFilm(looks: Looks): string {
	const [up, ahead] = [figureOf(looks, "waiting"), figureOf(looks, "awake")];
	return filmUrl(FILM_TICKS, inksOf(looks.paint), (tick) => {
		const sheet = new Sheet(BODY_SIZE.width / 2, BODY_SIZE.height / 2);
		for (const { x, y, ink } of up.cells) sheet.fill(x, y - BODY_TOP, 1, 1, INKS[ink]);
		const { look } = looksAhead(tick) ? ahead : up;
		const lid = isShut(0, tick) ? 1 : 0;
		for (const { x, y, wide, tall } of look) sheet.fill(x, y - BODY_TOP + lid, wide, tall - lid, INKS.light);
		return sheet;
	});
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

// The loose squares round it ----------------------------------------------------------------------------------------------

/** Lines to its right, as words on a page: their row, and how many squares. */
const LINES = [
	{ y: 3, many: 3 },
	{ y: 6, many: 2 },
	{ y: 9, many: 3 },
] as const;

/** Squares round a droid that light up together. */
type Mark = {
	readonly cells: readonly Cell[];
	/** How they light at a step of their round: fully, faintly or not at all. */
	readonly glow: (tick: number) => 1 | 0.35 | 0;
	/** How they look where nothing moves. */
	readonly still: number;
};

/** How many steps of a film one round of them takes. */
const ROUND_TICKS = { writing: 15, reading: 12, running: 8, helpers: 8 } as const satisfies Record<Doing, number>;

/** The lines, each square as `glow` says for its turn: a line begins four steps after the one above it. */
const lines = (round: number, still: number, glow: (since: number) => 1 | 0.35 | 0): readonly Mark[] =>
	LINES.flatMap(({ y, many }, line) =>
		Array.from({ length: many }, (_, n) => ({
			cells: [{ x: 14 + n * 2, y }],
			glow: (tick: number) => glow((tick - line * 4 - n + round) % round),
			still,
		})),
	);

/** A spark flares, fades and is gone. */
const spark = (since: number) => (since % 8 < 3 ? 1 : since % 8 < 6 ? 0.35 : 0);

/** What stands round a creature that takes up `taken`. */
const MARKS: Readonly<Record<Doing, (taken: readonly Cell[]) => readonly Mark[]>> = {
	// They grow, stand a while and are gone.
	writing: () => lines(ROUND_TICKS.writing, 1, (since) => (since < 14 ? 1 : 0)),
	// A light runs over them.
	reading: () => lines(ROUND_TICKS.reading, 0.35, (since) => (since < 2 ? 1 : 0.35)),
	running: (taken) => {
		// Outside of it alone: in a gap of its own, as under a crane's arm, they would hide what it is.
		const columns = taken.map(({ x }) => x);
		const rows = taken.map(({ y }) => y);
		const isInside = ({ x, y }: Cell) =>
			x >= Math.min(...columns) && x <= Math.max(...columns) && y >= Math.min(...rows) && y <= Math.max(...rows);
		const loose = around(new Set(taken.map(({ x, y }) => keyOf(x, y))), 3).filter(
			(cell) => !isInside(cell) && (cell.x * 7 + cell.y * 5) % (cell.far + 1) === 0,
		);
		return [0, 1, 2].map((turn) => ({
			cells: loose.filter(({ x, y }) => (x * 5 + y * 3) % 3 === turn),
			glow: (tick) => spark(tick + turn * 3),
			still: 1 - turn * 0.3,
		}));
	},
	// Two more, each a ring of squares.
	helpers: () =>
		[3, 9].map((top, turn) => ({
			cells: [0, 1, 2].flatMap((y) => [15, 16, 17].map((x) => ({ x, y: top + y }))).filter((_, n) => n !== 4),
			glow: (tick) => spark(tick + turn * 4),
			still: 1,
		})),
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
