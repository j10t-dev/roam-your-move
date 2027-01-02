import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BODIES, DESIGNS } from "../creature-bodies.ts";
import { cellsOf, dotPaths, pathOf, placesIn } from "../dots.ts";

const ALL = [...DESIGNS.map(({ body }) => body), ...BODIES];
const anywhere = () => true;

describe("the dots about a droid at work", () => {
	it("GIVEN any droid WHEN its dots' places are looked for THEN none touches it, is within its outline or further than three squares", () => {
		for (const { rows } of ALL) {
			const own = cellsOf(rows);
			const away = placesIn({ own, others: [], isFree: anywhere }).map(({ x, y }) =>
				Math.min(...own.map((cell) => Math.max(Math.abs(cell.x - x), Math.abs(cell.y - y)))),
			);

			assert.deepEqual([Math.min(...away), Math.max(...away)], [2, 3]);
			const isWithin = placesIn({ own, others: [], isFree: anywhere }).some(
				({ x, y }) =>
					x >= Math.min(...own.map((cell) => cell.x)) &&
					x <= Math.max(...own.map((cell) => cell.x)) &&
					y >= 0 &&
					y < rows.length,
			);
			assert.equal(isWithin, false, rows.join("\n"));
		}
	});

	it("GIVEN places WHEN a dot jumps through them THEN it never stays nor goes next door, and the first follows the last as well", () => {
		for (const { rows } of ALL) {
			const places = placesIn({ own: cellsOf(rows), others: [], isFree: anywhere });
			for (const seed of [1, 11, 14, 17, 20]) {
				const path = pathOf(places, seed, 7);
				for (const [n, { x, y }] of path.entries()) {
					const next = path[(n + 1) % path.length]!;
					assert.ok(Math.abs(next.x - x) + Math.abs(next.y - y) > 3, `${seed}: ${JSON.stringify(path)}`);
				}
			}
		}
	});

	it("GIVEN a droid's two dots WHEN they jump THEN they never meet, and a child has one", () => {
		for (const { rows } of ALL) {
			const room = { own: cellsOf(rows), others: [], isFree: anywhere };
			const [first, second] = dotPaths(room, 1);

			assert.deepEqual([first!.length, second!.length, dotPaths(room, 1, 1).length], [5, 7, 1]);
			for (const a of first!)
				for (const b of second!)
					assert.ok(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) >= 2, rows.join("\n"));
		}
	});

	it("GIVEN no room WHEN looked for THEN there are no dots", () => {
		assert.deepEqual(dotPaths({ own: cellsOf(ALL[0]!.rows), others: [], isFree: () => false }, 1), []);
	});
});
