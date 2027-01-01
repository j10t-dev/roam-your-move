// The little creature of a chat or a workspace as a picture: who it is by body and colour, how it stands by its outline and
// by the loose squares round it. Pure. At rest it has sunk and is faint, failed it is red with squares fallen off, one that
// asks stands in an amber ring. At work, lines of squares grow (writing), a light runs over them (reading) or sparks fly
// (running). Without any movement each of these still looks different.

import type { SessionId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { BODIES } from "./creature-bodies.ts";

/** What a chat at work is doing. */
export const DOINGS = ["writing", "reading", "running", "helpers"] as const;
/** See `DOINGS`. */
export type Doing = (typeof DOINGS)[number];

/** How a creature stands. `finished`: with something the person hasn't read; `resting`: read, or nothing yet. */
export type Pose = Doing | "asks" | "failed" | "finished" | "resting";

/** A picture's cells across and down. */
export const CREATURE_CELLS = { wide: 20, tall: 14 } as const;
/** A creature's width and height in CSS pixels, 2 to a cell. */
export const CREATURE_SIZE = { width: 40, height: 28 } as const;

/** Whose creature it is. */
export type Owner = SessionId | WorkspaceId;

/** The picture of `owner`'s creature, as an address. `moves`: with its movements. */
export function creatureUrl(owner: Owner, pose: Pose, moves: boolean): string {
	const key = `${owner} ${pose} ${moves}`;
	const made = URLS.get(key) ?? `data:image/svg+xml,${encodeURIComponent(creatureSvg(owner, pose, moves))}`;
	URLS.set(key, made);
	return made;
}
const URLS = new Map<string, string>();

/** A body's width and height in CSS pixels, with nothing round it. */
export const BODY_SIZE = { width: 24, height: 22 } as const;

/** The picture of a workspace's creature, as an address: awake, still, and with nothing round it. */
export function bodyUrl(place: WorkspaceId): string {
	const [wide, tall] = [BODY_SIZE.width / 2, BODY_SIZE.height / 2];
	// It stands one row above the foot of a chat's picture.
	const room = `0 ${CREATURE_CELLS.tall - 1 - tall} ${wide} ${tall}`;
	return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${room}" width="${wide * 6}" height="${tall * 6}" shape-rendering="crispEdges">${figureOf(place, "finished").figure}</svg>`)}`;
}

/** The body and colour of `owner`'s creature: the same wherever and whenever it is drawn. */
export function looksOf(owner: Owner): { readonly body: number; readonly colour: number } {
	// The id's last digits are random, its first ones the time it was made. Agents name a work's chats, so one may be no id.
	const random = Number.parseInt(owner.slice(-6), 16) || 0;
	return { body: random % BODIES.length, colour: Math.floor(random / BODIES.length) % COLOURS.length };
}

/** The creature itself, the cells it takes up, and its colour. */
function figureOf(owner: Owner, pose: Pose) {
	const looks = looksOf(owner);
	const { rows, eyes, fold } = BODIES[looks.body]!;
	const colour = COLOURS[looks.colour]!;
	const paint = pose === "failed" ? RED : colour;
	const sinks = pose === "resting" || pose === "failed";
	const shown = sinks ? rows.filter((_, y) => y !== fold && y !== fold + 1) : rows;
	const top = CREATURE_CELLS.tall - 1 - shown.length;
	const atWork = isDoing(pose);
	/** How far row `y` of the body is pushed right: it leans into its work, its feet stay, and a ring needs room. */
	const shift = (y: number) => (pose === "asks" ? 2 : atWork && y < shown.length - 4 ? 1 : 0);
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
		shape(eyesAt(eyeX, eyeY, pose), paint.light),
	].join("");
	return { figure, taken: new Set(cells.map(({ x, y }) => keyOf(x, y))), colour };
}

/** See `creatureUrl`. */
export function creatureSvg(owner: Owner, pose: Pose, moves: boolean): string {
	const { figure, taken, colour } = figureOf(owner, pose);
	const { wide, tall } = CREATURE_CELLS;
	return [
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} ${tall}" width="${wide * 6}" height="${tall * 6}" shape-rendering="crispEdges">`,
		moves ? `<style>${MOVEMENTS}</style>` : "",
		`<g class="${pose}"${pose === "resting" ? ' opacity=".5"' : ""}>${figure}</g>`,
		ROUND[pose]?.(taken, colour.main) ?? "",
		"</svg>",
	].join("");
}

/** Whether `pose` is one at work. */
export function isDoing(pose: Pose): pose is Doing {
	return (DOINGS as readonly string[]).includes(pose);
}

/** A creature's shades: its body, its darker parts, its eyes. */
export type Paint = { readonly main: string; readonly deep: string; readonly light: string };
const paint = (lightness: number, chroma: number, hue: number): Paint => {
	const at = (l: number, c: number) => `oklch(${l}% ${c} ${hue})`;
	return { main: at(lightness, chroma), deep: at(lightness - 20, chroma), light: at(lightness + 12, chroma / 2) };
};
/** Far apart, and none near the red of a failure or the amber of a call. */
const COLOURS: readonly Paint[] = [
	paint(80, 0.2, 135),
	paint(80, 0.14, 205),
	paint(76, 0.17, 345),
	paint(72, 0.16, 262),
	paint(80, 0.15, 165),
	paint(74, 0.17, 300),
	paint(86, 0.02, 90),
];
const RED: Paint = { main: "#ff5a52", deep: "#c2332f", light: "#ff8f88" };
const AMBER = "#ffab14";
/** What a creature has for a face. */
export const SCREEN = "#14171b";

/** The shades of colour `index` (`looksOf`). */
export function paintOf(index: number): Paint {
	return COLOURS[index]!;
}

// Cells ---------------------------------------------------------------------------------------------------------------

type Cell = { readonly x: number; readonly y: number };
const keyOf = (x: number, y: number) => y * 100 + x;

/** The outline of `cells`, each a square. */
function squares(cells: readonly Cell[]): string {
	return cells.map(({ x, y }) => `M${x} ${y}h1v1h-1z`).join("");
}

function shape(outline: string, fill: string, more = ""): string {
	return outline === "" ? "" : `<path d="${outline}" fill="${fill}"${more}/>`;
}

const box = (x: number, y: number, width: number, height: number) => `M${x} ${y}h${width}v${height}h-${width}z`;

function eyesAt(x: number, y: number, pose: Pose): string {
	const both = (eye: (at: number) => string) => eye(x) + eye(x + 4);
	switch (pose) {
		case "resting":
			return both((at) => box(at, y + 1, 2, 1));
		case "failed":
			return box(x - 1, y + 1, 3, 1) + box(x + 4, y + 1, 3, 1);
		case "asks":
			return both((at) => box(at, y - 1, 2, 3));
		default:
			return both((at) => box(at, y, 2, 2));
	}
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
const ROUND: Readonly<Partial<Record<Pose, (taken: ReadonlySet<number>, main: string) => string>>> = {
	writing: (_, main) => lines("grow", main),
	reading: (_, main) => lines("light", main),
	running: (taken, main) => {
		const loose = around(taken, 3).filter(({ x, y, far }) => (x * 7 + y * 5) % (far + 1) === 0);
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
	asks: (taken) =>
		`<g class="call">${shape(squares(around(taken, 2).filter(({ far }) => far === 2)), AMBER)}${shape(box(17, 1, 3, 7) + box(17, 10, 3, 3), AMBER)}</g>`,
	failed: () =>
		shape(
			squares(
				[
					[13, 12],
					[14, 12],
					[16, 12],
					[17, 12],
					[19, 12],
					[14, 11],
					[16, 11],
					[15, 10],
					[13, 7],
					[17, 5],
				].map(([x, y]) => ({ x: x!, y: y! })),
			),
			RED.main,
		),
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

/** Steps, as befits cells. A call hops four times and is still; the others at work go on, a little. */
const MOVEMENTS = [
	"@keyframes hop{40%{transform:translateY(-1px)}}.asks,.call{animation:hop .5s steps(2) 4}",
	"@keyframes bob{50%{transform:translateY(1px)}}.writing,.running,.helpers{animation:bob 1.4s steps(1) infinite}",
	"@keyframes grow{0%{opacity:0}2%,90%{opacity:1}100%{opacity:0}}.grow{animation:grow 3s steps(1) infinite both}",
	"@keyframes light{0%{opacity:1}14%{opacity:.35}}.light{opacity:.35;animation:light 2.4s steps(1) infinite}",
	"@keyframes spark{0%{opacity:1}40%{opacity:.4}70%{opacity:0}}.spark{animation:spark 1.5s steps(1) infinite}",
].join("");
