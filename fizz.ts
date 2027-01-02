// Small squares that bubble off a droid's head while it works. Pure.

import type { Paint } from "./creature-paint.ts";

/** One bubble: the square it starts at, above the head, which may be above the picture's own first row. */
export type Bubble = { readonly x: number; readonly y: number };

/** The movement of bubbles that `rise` so many squares, for a picture's `<style>`. */
export const FIZZ = [
	"@keyframes fizz3{0%{opacity:0}8%{opacity:1}35%{transform:translateY(-1px)}60%{transform:translateY(-2px);opacity:.8}80%{transform:translateY(-3px);opacity:.4}100%{transform:translateY(-3px);opacity:0}}",
	"@keyframes fizz1{0%{opacity:0}15%{opacity:1}45%{transform:translateY(-1px);opacity:.7}75%,100%{transform:translateY(-1px);opacity:0}}",
].join("");

/** Draws `bubbles` in the colours of `paint`. `seed`: so that not all droids bubble alike. */
export function fizzOf(bubbles: readonly Bubble[], rise: 1 | 3, paint: Paint, seed: number): string {
	return bubbles
		.map(({ x, y }, n) => {
			const length = 1.5 + ((seed + n * 7) % 10) * 0.13;
			// Each at another point of its rise.
			const begun = length * ((n * 0.37 + seed * 0.1) % 1);
			return `<rect x="${x}" y="${y}" width="1" height="1" fill="${n % 3 === 0 ? paint.light : paint.main}" style="animation:fizz${rise} ${length.toFixed(2)}s steps(1) -${begun.toFixed(2)}s infinite both"/>`;
		})
		.join("");
}

/** Where bubbles leave a parent's head: spread over its width, each right above what is highest there. */
export function aboveHead(rows: readonly string[]): readonly Bubble[] {
	return [3, 5, 8, 10].flatMap((x) => {
		const y = topAt(rows, x);
		return y === undefined ? [] : [{ x, y: y - 1 }];
	});
}

/**
 * Where one leaves a child's head: where its head is lowest, as the workspace's name stands right above. Where it has a
 * flat head, in the one row between the two.
 */
export function aboveChild(rows: readonly string[]): readonly Bubble[] {
	const tops = [...rows[0]!].flatMap((_, x) => {
		const y = topAt(rows, x);
		return y === undefined ? [] : [{ x, y }];
	});
	const lowest = Math.max(...tops.map(({ y }) => y).filter((y) => y < rows.length / 2));
	const spot = tops.find(({ y }) => y === lowest)!;
	return [{ x: spot.x, y: spot.y - 1 }];
}

function topAt(rows: readonly string[], x: number): number | undefined {
	const y = rows.findIndex((row) => row[x] !== ".");
	return y === -1 ? undefined : y;
}
