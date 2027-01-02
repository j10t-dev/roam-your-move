// The movements of a droid at work, a step of `film.ts` at a time: its own part goes its way and then rests, as a machine
// acts within its own shape, it blinks now and then, and dots jump about it (`dots.ts`). Each at times of its own, as what
// moves in step looks lifeless. Pure.

import type { Cell } from "./dots.ts";

/** How many steps the film of a droid has: 14 seconds, in which dots of 5 and 7 places come round together. */
export const FILM_TICKS = 70;
/** How many steps a dot stays. */
const DOT_TICKS = 2;

/** The part of a droid that moves by itself, such as a crane's hook. */
export type Part = {
	readonly has: (cell: Cell, colour: string) => boolean;
	/** Of those, the ones it also leaves in their place, such as the rope a hook hangs on. */
	readonly leaves?: (cell: Cell) => boolean;
	/** Where it goes, step by step, from where it is drawn. */
	readonly way: readonly Cell[];
};

const HOME: Cell = { x: 0, y: 0 };
/** When a part sets out. Uneven, and it rests longer than it moves. */
const SETS_OUT = [3, 24, 51] as const;

/** Where a part that goes `way` is at step `tick`, from where it is drawn. */
export function partAt(way: readonly Cell[], tick: number): Cell {
	for (const start of SETS_OUT) {
		const step = way[tick - start];
		if (step !== undefined) return step;
	}
	return HOME;
}

/** The steps at which eyes are shut, every 4 to 6 seconds. Seldom, as they are in sight all day. */
const SHUT_AT = [0, 21, 49] as const;

/** Whether the eyes of droid `turn` are shut at step `tick`: no two blink together. */
export function isShut(turn: number, tick: number): boolean {
	return SHUT_AT.some((at) => (at + 11 + turn * 9) % FILM_TICKS === tick);
}

/** Where a dot on `path` is at step `tick`. */
export function dotAt(path: readonly Cell[], tick: number): Cell {
	return path[Math.floor(tick / DOT_TICKS) % path.length]!;
}

/** How many steps a bob takes, down and up. */
export const BOB_TICKS = 7;

/** Whether child `turn` is down at step `tick`, in its bob. */
export function isDown(turn: number, tick: number): boolean {
	return (tick + turn * 2) % BOB_TICKS >= 4;
}

/** When a droid that asks waves, twice each time. Seldom: what needs the person is the "!", which stands. */
const WAVES_AT = [20, 24, 55, 59] as const;

/** Whether the arm of droid `turn`, which asks, is over at step `tick`; else it is up. */
export function isWaved(turn: number, tick: number): boolean {
	return WAVES_AT.some((at) => [0, 1].includes((tick - at - turn * 5 + FILM_TICKS) % FILM_TICKS));
}
