// The creatures' bodies, in cells. Our own drawings, and all of them machines. Each has one thing of its own that is not the
// same on both sides, so that they are told apart by outline, and a screen for a face.

import { type Paint, paintOf } from "./creature-paint.ts";
import type { Part } from "./moves.ts";

/** One body. `rows`: `m` its colour, `d` the darker, `s` the screen, `.` nothing. */
export type Body = {
	/** 12 by at most 11. */
	readonly rows: readonly string[];
	/** The eyes' upper row, and the left cell of the left one. */
	readonly eyes: { readonly x: number; readonly y: number };
	/** The first of the two rows that go when it sinks down. */
	readonly fold: number;
	/** Its children: 8 by 7. */
	readonly small: Small;
	/** What of it moves while it works; without one it only blinks. */
	readonly part?: Part;
};

/** A body's child. `row` is drawn as one of `varied`, which is what it has of its own. */
export type Small = {
	readonly rows: readonly string[];
	/** The eyes' upper row, and the cell of each. */
	readonly eyes: { readonly y: number; readonly left: number; readonly right: number };
	readonly row: number;
	readonly varied: readonly string[];
	/** Its rows while it asks, its arm up and then waved, where it has an arm of its own; one is added to all others. */
	readonly asks?: readonly [up: readonly string[], waved: readonly string[]];
};

/** A way along one line: out to `far` squares, `hold` steps there, and back. */
const outAndBack = (far: number, hold: number, along: "x" | "y"): Part["way"] => {
	const out = Array.from({ length: Math.abs(far) + 1 }, (_, n) => n * Math.sign(far));
	const ways = [...out, ...Array.from({ length: hold }, () => far), ...out.slice(1, -1).reverse()];
	return ways.map((n) => (along === "x" ? { x: n, y: 0 } : { x: 0, y: n }));
};

const body = (x: number, y: number, fold: number, small: Small, ...rows: string[]): Body => ({
	rows,
	eyes: { x, y },
	fold,
	small,
});
const small = (left: number, right: number, y: number, row: number, varied: string[], ...rows: string[]): Small => ({
	rows,
	eyes: { y, left, right },
	row,
	varied,
});

/** For workspaces nobody has drawn one for yet, and for chats: picked by their id. */
export const BODIES: readonly Body[] = [
	// A machine with one bent aerial.
	body(
		3,
		5,
		7,
		small(
			2,
			5,
			2,
			0,
			["......d.", ".d......", "...d...."],
			"......d.",
			".mmmmmm.",
			"mssssssm",
			"mssssssm",
			"mmmmmmmm",
			".mmmmmm.",
			".d....d.",
		),
		".........dd.",
		".........d..",
		".mmmmmmmmmm.",
		".mssssssssm.",
		"dmssssssssm.",
		"dmssssssssmd",
		".mssssssssmd",
		".mssssssssm.",
		".mmmmmmmmmm.",
		".mmmmmmmmmm.",
		"..dd....dd..",
	),
	// A box with one horn.
	body(
		3,
		5,
		8,
		small(
			2,
			5,
			2,
			0,
			[".d......", "....d...", "......d."],
			".d......",
			"mmmmmmmm",
			"mssssssm",
			"mssssssm",
			"mmmmmmmm",
			"mmmmmmmm",
			"mm...m..",
		),
		".d..........",
		".ddd........",
		".mmmmmmmmmm.",
		"mmmmmmmmmmmm",
		"mssssssssssm",
		"mssssssssssm",
		"mssssssssssm",
		"mmmmmmmmmmmm",
		"mmmmmmmmmmmm",
		"mmmmmmmmmmmm",
		"mmm....mmm..",
	),
	// A saucer that hangs a little.
	body(
		3,
		3,
		1,
		small(
			2,
			5,
			2,
			6,
			[".d....d.", "..d..d..", ".d..d..."],
			"...mm...",
			".mmmmmm.",
			"mssssssm",
			"mssssssm",
			"mmmmmmmm",
			"dddddddd",
			".d....d.",
		),
		"....mmmm....",
		"..mmmmmmmm..",
		".mmssssssmm.",
		".mssssssssm.",
		".mssssssssm.",
		".mssssssssm.",
		".mmmmmmmmmm.",
		"mmmmmmmmmmmm",
		"dddddddddddd",
		"..d.......d.",
	),
	// A kettle with a spout.
	body(
		2,
		5,
		8,
		small(
			1,
			4,
			2,
			0,
			["...dd...", "..d.....", "...d...."],
			"...dd...",
			".mmmmm.m",
			"ssssssmm",
			"ssssssm.",
			"mmmmmmm.",
			"mmmmmmm.",
			".ddddd..",
		),
		"....dd......",
		"..mmmmmm....",
		".mmmmmmmm.mm",
		".mmmmmmmmmm.",
		".ssssssssmm.",
		".ssssssssm..",
		".ssssssssm..",
		".mmmmmmmmm..",
		".mmmmmmmmm..",
		".mmmmmmmmm..",
		"..ddddddd...",
	),
	// A television with one aerial long and one short.
	body(
		3,
		5,
		8,
		small(
			2,
			5,
			2,
			0,
			[".d...d..", "..d.....", ".....d.."],
			".d...d..",
			"mmmmmmmm",
			"mssssssd",
			"mssssssm",
			"mmmmmmmm",
			"mmmmmmmm",
			".d....d.",
		),
		".d..........",
		"..d....d....",
		"mmmmmmmmmmmm",
		"mssssssssmdm",
		"mssssssssmmm",
		"mssssssssmdm",
		"mssssssssmmm",
		"mmmmmmmmmmmm",
		"mmmmmmmmmmmm",
		".dd......dd.",
	),
];

/** A creature drawn for one workspace. */
export type Design = {
	/** Found in the workspace's name, in small letters. */
	readonly word: string;
	readonly body: Body;
	readonly paint: Paint;
};

/**
 * The creatures drawn for a workspace, j10t's picks. To make one for a new workspace, add it here: a machine that is what
 * the workspace does, told by its outline alone at 24 by 22 pixels, and its child. Then look at it in the sidebar.
 */
export const DESIGNS: readonly Design[] = [
	{
		// A crane, which reaches over its head and holds a hook.
		word: "workshop",
		paint: paintOf(80, 0.2, 135),
		body: {
			...body(
				1,
				5,
				4,
				{
					...small(
						1,
						3,
						3,
						3,
						["sssss.dd", "sssss..d", "sssssddd"],
						"..dddddd",
						"..d....d",
						"mmmmm..d",
						"sssss.dd",
						"sssss...",
						"mmmmm...",
						"dddddd..",
					),
					asks: [
						[".......d", "......dd", "mmmmm.d.", "sssssdd.", "sssss...", "mmmmm...", "dddddd.."],
						[".....d..", ".....dd.", "mmmmm.d.", "sssssdd.", "sssss...", "mmmmm...", "dddddd.."],
					],
				},
				".ddddddddddd",
				"..d........d",
				"mmmmmmmm...d",
				"mmmmmmmm...d",
				"ssssssss.ddd",
				"ssssssss.d..",
				"ssssssss.ddd",
				"ssssssss....",
				"mmmmmmmm....",
				"mmmmmmmm....",
				"dddddddddd..",
			),
			// It lets its hook down.
			part: {
				has: ({ x, y }) => x > 8 && y > 0 && y < 7,
				leaves: ({ x }) => x === 11,
				way: outAndBack(3, 3, "y"),
			},
		},
	},
	{
		// A printer, its head running along the top. In Prusa's orange and black, as light as black can be and still be seen.
		word: "printing",
		paint: { main: "#fa6831", deep: "#4b4b4f", light: "#ffffff", face: "oklch(30% 0.012 285)" },
		body: {
			...body(
				3,
				5,
				4,
				small(
					2,
					5,
					2,
					1,
					["d...mm.d", "dmm....d", "d..mm..d", "d....mmd"],
					"dddddddd",
					"d...mm.d",
					"dssssssd",
					"dssssssd",
					"mmmmmmmm",
					"mmmmmmmm",
					"d......d",
				),
				"dddddddddddd",
				"d.....mmm..d",
				"d......m...d",
				"d..........d",
				"dssssssssssd",
				"dssssssssssd",
				"dssssssssssd",
				"dssssssssssd",
				"mmmmmmmmmmmm",
				"mmmmmmmmdmmm",
				"dd........dd",
			),
			// Its head runs along the rail.
			part: { has: ({ y }, colour) => colour === "m" && y < 3, way: outAndBack(-4, 2, "x") },
		},
	},
	{
		// A drop, in the red and white of Blood's own site.
		word: "blood",
		paint: { main: "#dc1f3a", deep: "#8a1024", light: "#ffffff", face: "oklch(27% 0.085 20)" },
		body: {
			...body(
				3,
				5,
				4,
				small(
					2,
					5,
					3,
					0,
					["...mm...", "..mm....", "...m....", "...mm..m"],
					"...mm...",
					"..mmmm..",
					".mmmmmm.",
					"mssssssm",
					"mssssssm",
					"mmmmmmmm",
					".mmmmdd.",
				),
				".....mm.....",
				"....mmmm....",
				"..mmmmmmmm..",
				".mmmmmmmmmm.",
				"mssssssssssm",
				"mssssssssssm",
				"mssssssssssm",
				"mssssssssssm",
				"mmmmmmmmmmmm",
				".mmmmmmmmdd.",
				"...mmmmdd...",
			),
			// Its tip wobbles.
			part: { has: ({ y }) => y === 0, way: [...outAndBack(1, 0, "x"), ...outAndBack(-1, 0, "x")] },
		},
	},
	{
		// A mailbox on its post, the flag up.
		word: "mail",
		paint: paintOf(72, 0.16, 262),
		body: {
			...body(
				2,
				5,
				4,
				small(
					2,
					5,
					2,
					0,
					["......dd", "........", "....dddd"],
					"......dd",
					".mmmmmd.",
					"mssssssm",
					"mssssssm",
					"mmmmmmmm",
					"...dd...",
					"...dd...",
				),
				".........ddd",
				".........ddd",
				"..mmmmmmmd..",
				".mmmmmmmmd..",
				"mssssssssmm.",
				"mssssssssmm.",
				"mssssssssmm.",
				"mssssssssmm.",
				"mmmmmmmmmmm.",
				".....dd.....",
				".....dd.....",
			),
			// Its flag goes down and up again.
			part: { has: ({ x, y }) => x > 8 && y < 2, way: outAndBack(2, 2, "y") },
		},
	},
];
