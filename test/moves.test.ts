import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DESIGNS } from "../creature-bodies.ts";
import { cellsOf } from "../dots.ts";
import { FILM_TICKS, isShut, partAt } from "../moves.ts";

describe("a droid's movements at work", () => {
	it("GIVEN a droid with a part of its own WHEN the part goes its way THEN it stays in the droid's box, never covers its face, and ends where it began", () => {
		for (const { body, word } of DESIGNS) {
			const { part, rows } = body;
			assert.ok(part !== undefined, word);
			const moving = (["m", "d"] as const).flatMap((colour) =>
				cellsOf(rows, 0, 0, colour).filter((cell) => part.has(cell, colour)),
			);
			assert.ok(moving.length > 0, word);
			for (const step of part.way)
				for (const { x, y } of moving) {
					const [right, down] = [x + step.x, y + step.y];
					assert.ok(right >= 0 && right < 12 && down >= 0 && down < rows.length, `${word}: ${right}, ${down}`);
					assert.notEqual(rows[down]![right], "s", word);
				}
			const last = part.way.at(-1)!;
			assert.ok(Math.abs(last.x) + Math.abs(last.y) <= 1, word);
		}
	});

	it("GIVEN a film's length WHEN droids blink THEN each does a few times, for one step, and no two at once", () => {
		const ticks = Array.from({ length: FILM_TICKS }, (_, tick) => tick);
		const shut = [0, 1, 2, 3, 4].map((turn) => ticks.filter((tick) => isShut(turn, tick)));

		for (const own of shut) assert.equal(own.length, 3);
		assert.equal(new Set(shut.flat()).size, shut.flat().length);
	});

	it("GIVEN the part's way WHEN a film is over THEN it is at home again, and it rests longer than it moves", () => {
		for (const { body, word } of DESIGNS) {
			const ticks = Array.from({ length: FILM_TICKS }, (_, tick) => partAt(body.part!.way, tick));

			assert.deepEqual(
				[ticks[0], ticks.at(-1)],
				[
					{ x: 0, y: 0 },
					{ x: 0, y: 0 },
				],
				word,
			);
			assert.ok(ticks.filter(({ x, y }) => x === 0 && y === 0).length > FILM_TICKS / 2, word);
		}
	});
});
