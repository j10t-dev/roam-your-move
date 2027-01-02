import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fizzingUrl } from "../creature.ts";
import { BODIES, DESIGNS } from "../creature-bodies.ts";
import { COLOURS } from "../creature-paint.ts";
import { aboveChild, aboveHead } from "../fizz.ts";

const ALL = [...DESIGNS.map(({ body }) => body), ...BODIES];

describe("the bubbles over a droid at work", () => {
	it("GIVEN any droid WHEN it bubbles THEN each bubble starts right above its head, in the picture and in a free square", () => {
		for (const { rows } of ALL) {
			const bubbles = aboveHead(rows);

			assert.ok(bubbles.length >= 3, rows.join("\n"));
			for (const { x, y } of bubbles) {
				assert.notEqual(rows[y + 1]![x], ".", rows.join("\n"));
				assert.ok(y === -1 || rows[y]![x] === ".", rows.join("\n"));
			}
		}
	});

	it("GIVEN any child WHEN it bubbles THEN it is one bubble, no higher than the row above its head", () => {
		for (const { small } of ALL) {
			const bubbles = aboveChild(small.rows);

			assert.equal(bubbles.length, 1);
			assert.ok(bubbles[0]!.y >= -1, small.rows.join("\n"));
		}
	});

	it("GIVEN a droid at work WHEN drawn THEN its bubbles are in its own two light colours", () => {
		for (const body of ALL) {
			const drawn = decodeURIComponent(fizzingUrl({ body, paint: COLOURS[0]! }));
			const colours = [...drawn.matchAll(/<rect[^>]*fill="([^"]+)"/g)].map(([, fill]) => fill!);

			assert.ok(colours.length > 0 && colours.every((fill) => [COLOURS[0]!.main, COLOURS[0]!.light].includes(fill)));
		}
	});
});
