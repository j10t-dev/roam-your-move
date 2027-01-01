// The creatures' bodies, in cells. Our own drawings. Each has one thing of its own that is not the same on both sides, so
// that they are told apart by outline, and a screen for a face.

/** One body. `rows`: `m` its colour, `d` the darker, `s` the screen, `.` nothing. */
export type Body = {
	readonly rows: readonly string[];
	/** The eyes' upper row, and the left cell of the left one. */
	readonly eyes: { readonly x: number; readonly y: number };
	/** The first of the two rows that go when it sinks down. */
	readonly fold: number;
};

const body = (x: number, y: number, fold: number, ...rows: string[]): Body => ({ rows, eyes: { x, y }, fold });

export const BODIES: readonly Body[] = [
	// A machine with one bent aerial.
	body(
		3,
		5,
		7,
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
	// A ghost whose hem has come loose on one side.
	body(
		3,
		4,
		6,
		"...mmmmm....",
		"..mmmmmmmm..",
		".mmmmmmmmmm.",
		".mssssssssm.",
		".mssssssssm.",
		".mssssssssm.",
		".mmmmmmmmmm.",
		".mmmmmmmmmm.",
		".mmmmmmmmmm.",
		".mm.mmm.mmmm",
		".m...m...mmm",
	),
	// A box with one horn.
	body(
		3,
		5,
		8,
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
	// A mushroom whose cap sits askew.
	body(
		4,
		6,
		2,
		"...mmmmm....",
		"..mmmmmmmm..",
		".mmmmmmmmmmm",
		"mmmmmmmmmmmm",
		"mmmmmmmmmmm.",
		"mm.dssssssd.",
		"...dssssssd.",
		"...dssssssd.",
		"...dssssssd.",
		"...dddddddd.",
		"...dddddd...",
	),
	// A comb that has lost a tooth.
	body(
		3,
		5,
		7,
		".m.m....m.m.",
		".m.m.m..m.m.",
		".mmmmmmmmmm.",
		".mssssssssm.",
		".mssssssssm.",
		".mssssssssm.",
		".mssssssssm.",
		".mmmmmmmmmm.",
		".mmmmmmmmmm.",
		".dddddddddd.",
		".d.d.d...d..",
	),
];
