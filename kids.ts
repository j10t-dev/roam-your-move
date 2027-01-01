// The children of a workspace's creature: one for each thread at work, half its size, in its colour and after its shape,
// with one thing of its own. Pure. A few are drawn and the rest are a number, so that a row stays one row however many run.

import type { SessionId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { looksOf, paintOf, SCREEN } from "./creature.ts";

/** How many are drawn at most. Where there are more, the number takes the last one's room. */
export const MOST_KIDS = 4;

/** A child's cells across and down, with a row to bob into. 2 CSS pixels to a cell. */
const CELLS = { wide: 8, tall: 8 } as const;
const GAP = 2;

/** The children of `place`'s creature for the threads `atWork`. */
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
export function kidsOf(place: WorkspaceId, atWork: readonly SessionId[]): Kids | undefined {
	if (atWork.length === 0) return undefined;
	const shown = [...atWork].sort().slice(0, atWork.length > MOST_KIDS ? MOST_KIDS - 1 : MOST_KIDS);
	const wide = shown.length * (CELLS.wide + GAP) - GAP;
	return {
		picture: (moves) => `data:image/svg+xml,${encodeURIComponent(kidsSvg(place, shown, wide, moves))}`,
		width: wide * 2,
		height: CELLS.tall * 2,
		more: atWork.length - shown.length,
	};
}

function kidsSvg(place: WorkspaceId, kids: readonly SessionId[], wide: number, moves: boolean): string {
	const all = kids.map((kid, n) => `<g transform="translate(${n * (CELLS.wide + GAP)})">${kidOf(place, kid, n)}</g>`);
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
function kidOf(place: WorkspaceId, kid: SessionId, turn: number): string {
	const parent = looksOf(place);
	const { rows, eyes } = SMALL[parent.body]!;
	const own = looksOf(kid);
	const [top, feet] = [TOPS[own.body % TOPS.length]!, FEET[own.colour % FEET.length]!];
	const cells = [
		[...rows[0]!].map((part, x) => (part === "." && top[x] !== "." ? top[x] : part)).join(""),
		...rows.slice(1),
		feet,
	];
	const ofPart = (part: string) =>
		cells
			.flatMap((row, y) => [...row].flatMap((found, x) => (found === part ? [`M${x} ${y}h1v1h-1z`] : [])))
			.join("");
	const { main, deep, light } = paintOf(parent.colour);
	return [
		`<g class="kid" style="animation-delay:${turn * -0.35}s">`,
		`<path d="${ofPart("m")}" fill="${main}"/>`,
		`<path d="${ofPart("d")}" fill="${deep}"/>`,
		`<path d="${ofPart("s")}" fill="${SCREEN}"/>`,
		`<path d="M2 ${eyes}h1v2h-1zM5 ${eyes}h1v2h-1z" fill="${light}"/>`,
		"</g>",
	].join("");
}

/** The bodies of `creature-bodies.ts`, in their order, in six rows: `eyes` is the eyes' upper one. The feet are a child's own. */
const SMALL: readonly { readonly rows: readonly string[]; readonly eyes: number }[] = [
	{ eyes: 2, rows: ["......d.", ".mmmmmm.", "mssssssm", "mssssssm", ".mmmmmm.", ".mmmmmm."] },
	{ eyes: 2, rows: ["..mmm...", ".mmmmmm.", "mssssssm", "mssssssm", "mmmmmmmm", "mmmmmmmm"] },
	{ eyes: 2, rows: [".d......", "mmmmmmmm", "mssssssm", "mssssssm", "mmmmmmmm", "mmmmmmmm"] },
	{ eyes: 2, rows: ["...mm...", ".mmmmmm.", "mssssssm", "mssssssm", "mmmmmmmm", "dddddddd"] },
	{ eyes: 2, rows: ["...dd...", ".mmmmm.m", "ssssssmm", "ssssssm.", "mmmmmmm.", ".mmmmm.."] },
	{ eyes: 2, rows: [".d...d..", "mmmmmmmm", "mssssssd", "mssssssm", "mmmmmmmm", "mmmmmmmm"] },
	{ eyes: 3, rows: ["..mmm...", ".mmmmmm.", "mmmmmmmm", "dssssssd", "dssssssd", ".dddddd."] },
	{ eyes: 2, rows: [".m.m.m..", "mmmmmmmm", "mssssssm", "mssssssm", "mmmmmmmm", "dddddddd"] },
];
/** What each has on its head and stands on, of its own. */
const TOPS = ["........", "d.......", ".......d", "....d...", "d......d"] as const;
const FEET = [".d....d.", "..d..d..", ".dd..dd.", ".d..d.d.", "..dddd.."] as const;
