import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import { dottedUrl } from "../creature.ts";
import { BODIES, DESIGNS } from "../creature-bodies.ts";
import { COLOURS } from "../creature-paint.ts";
import { cellsOf, dotsOf, pathOf, placesIn } from "../dots.ts";
import { kidsOf } from "../kids.ts";

const ALL = [...DESIGNS.map(({ body }) => body), ...BODIES];
const anywhere = () => true;

describe("the dots about a droid at work", () => {
	it("GIVEN any droid WHEN its dots' places are looked for THEN none touches it, and none is further than three squares", () => {
		for (const { rows } of ALL) {
			const own = cellsOf(rows);
			const away = placesIn({ own, others: [], isFree: anywhere }).map(({ x, y }) =>
				Math.min(...own.map((cell) => Math.max(Math.abs(cell.x - x), Math.abs(cell.y - y)))),
			);

			assert.deepEqual([Math.min(...away), Math.max(...away)], [2, 3]);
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

	it("GIVEN a droid with its children WHEN drawn moving THEN each of them has two dots, and still none has any", () => {
		const threads = ["000001", "000002", "000003"].map((end) => `01a2d237-1111-733b-8f3e-713dca${end}` as SessionId);
		for (const body of ALL) {
			const looks = { body, paint: COLOURS[0]! };
			const kids = kidsOf(looks, threads)!;
			const count = (picture: string) => decodeURIComponent(picture).match(/<rect/g)?.length ?? 0;

			assert.deepEqual(
				[count(dottedUrl(looks, [])), count(kids.picture(true)), count(kids.picture(false))],
				[2, 6, 0],
				body.rows.join("\n"),
			);
		}
	});

	it("GIVEN a droid's two dots WHEN they jump THEN they never meet", () => {
		for (const body of ALL) {
			const drawn = decodeURIComponent(dottedUrl({ body, paint: COLOURS[0]! }, []));
			const [first, second] = [...drawn.matchAll(/@keyframes \w+\{(.*?)\}\}/g)].map(([, steps]) =>
				[...steps!.matchAll(/translate\((-?\d+)px,(-?\d+)px\)/g)].map(([, x, y]) => ({
					x: Number(x),
					y: Number(y),
				})),
			);

			assert.deepEqual([first!.length, second!.length], [5, 7]);
			for (const a of first!)
				for (const b of second!)
					assert.ok(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) >= 2, body.rows.join("\n"));
		}
	});

	it("GIVEN no room WHEN drawn THEN there are no dots", () => {
		const room = { own: cellsOf(ALL[0]!.rows), others: [], isFree: () => false };

		assert.equal(dotsOf(room, COLOURS[0]!, 1), "");
	});
});
