import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import type { Looks } from "../creature.ts";
import { BODIES, DESIGNS } from "../creature-bodies.ts";
import { kidsOf, MOST_KIDS } from "../kids.ts";

const PARENT: Looks = DESIGNS[0]!;
const threads = (many: number) =>
	Array.from(
		{ length: many },
		(_, n) => `01a2d237-1111-733b-8f3e-713dca${(n * 7919).toString(16).padStart(6, "0")}` as SessionId,
	);
const drawn = (kids: ReturnType<typeof kidsOf>) => decodeURIComponent(kids!.picture(false));

describe("the children of a workspace's creature", () => {
	it("GIVEN no thread at work WHEN asked for THEN there are none", () => {
		assert.equal(kidsOf(PARENT, []), undefined);
	});

	it("GIVEN fifty threads at work WHEN drawn THEN a few stand there and the rest are a number, in no more room", () => {
		const few = kidsOf(PARENT, threads(MOST_KIDS))!;
		const many = kidsOf(PARENT, threads(50))!;

		assert.deepEqual([few.more, many.more], [0, 51 - MOST_KIDS]);
		assert.ok(many.width < few.width);
		assert.equal(drawn(many).match(/class="kid"/g)?.length, MOST_KIDS - 1);
	});

	it("GIVEN a droid that fills its box and one that doesn't WHEN their children stand beside them THEN only the first has a square more between them", () => {
		const looks = (word: string): Looks => DESIGNS.find((design) => design.word === word)!;
		const [crane, printer, drop, mailbox] = ["workshop", "printing", "blood", "mail"].map(
			(word) => kidsOf(looks(word), threads(4))!,
		);

		assert.deepEqual([crane!.away, printer!.away, drop!.away, mailbox!.away], [2, 4, 2, 2]);
		assert.equal(printer!.width - crane!.width, 3 * 2);
		assert.deepEqual([drop!.width, mailbox!.width], [crane!.width, crane!.width]);
	});

	it("GIVEN the same threads in another order WHEN drawn THEN none changes places", () => {
		const some = threads(3);

		assert.equal(drawn(kidsOf(PARENT, some)), drawn(kidsOf(PARENT, [...some].reverse())));
	});

	it("GIVEN any body WHEN its children are drawn THEN every cell is in the picture, and not all look the same", () => {
		for (const body of [...DESIGNS.map((design) => design.body), ...BODIES]) {
			const picture = drawn(kidsOf({ body, paint: PARENT.paint }, threads(4)));
			for (const [, x, y] of picture.matchAll(/M(\d+) (\d+)/g))
				assert.ok(Number(x) < 8 && Number(y) < 7, body.small.rows.join("\n"));
			const kids = picture
				.split('class="kid"')
				.slice(1)
				.map((kid) => kid.slice(kid.indexOf("<path"), kid.indexOf("</g>")));
			assert.ok(new Set(kids).size > 1, body.small.rows.join("\n"));
		}
	});
});
