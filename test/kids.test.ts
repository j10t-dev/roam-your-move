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
const EVERY_BODY = [...DESIGNS.map((design) => design.body), ...BODIES];
const drawn = (kids: ReturnType<typeof kidsOf>) => decodeURIComponent(kids!.picture(false));

describe("the children of a workspace's creature", () => {
	it("GIVEN no thread at work WHEN asked for THEN there are none", () => {
		assert.equal(kidsOf(PARENT, { asking: [], failed: [], atWork: [] }), undefined);
	});

	it("GIVEN fifty threads at work WHEN drawn THEN a few stand there and the rest are a number, in no more room", () => {
		const few = kidsOf(PARENT, { asking: [], failed: [], atWork: threads(MOST_KIDS) })!;
		const many = kidsOf(PARENT, { asking: [], failed: [], atWork: threads(50) })!;

		assert.deepEqual([few.more, many.more], [0, 51 - MOST_KIDS]);
		assert.ok(many.width < few.width);
		assert.equal(drawn(many).match(/class="kid"/g)?.length, MOST_KIDS - 1);
	});

	it("GIVEN a droid that fills its box and one that doesn't WHEN their children stand beside them THEN only the first has a square more between them", () => {
		const looks = (word: string): Looks => DESIGNS.find((design) => design.word === word)!;
		const [crane, printer, drop, mailbox] = ["workshop", "printing", "blood", "mail"].map(
			(word) => kidsOf(looks(word), { asking: [], failed: [], atWork: threads(4) })!,
		);

		assert.deepEqual([crane!.away, printer!.away, drop!.away, mailbox!.away], [2, 4, 2, 2]);
		assert.equal(printer!.width - crane!.width, 3 * 2);
		assert.deepEqual([drop!.width, mailbox!.width], [crane!.width, crane!.width]);
	});

	it("GIVEN the same threads in another order WHEN drawn THEN none changes places", () => {
		const some = threads(3);

		assert.equal(
			drawn(kidsOf(PARENT, { asking: [], failed: [], atWork: some })),
			drawn(kidsOf(PARENT, { asking: [], failed: [], atWork: [...some].reverse() })),
		);
	});

	it("GIVEN any body WHEN its children are drawn THEN every cell is in the picture, and not all look the same", () => {
		for (const body of EVERY_BODY) {
			const picture = drawn(kidsOf({ body, paint: PARENT.paint }, { asking: [], failed: [], atWork: threads(4) }));
			for (const [, x, y] of picture.matchAll(/M(\d+) (\d+)/g))
				assert.ok(Number(x) < 8 && Number(y) < 7, body.small.rows.join("\n"));
			const kids = picture
				.split('class="kid"')
				.slice(1)
				.map((kid) => kid.slice(kid.indexOf("<path"), kid.indexOf("</g>")));
			assert.ok(new Set(kids).size > 1, body.small.rows.join("\n"));
		}
	});

	describe("threads that ask", () => {
		it("GIVEN any body WHEN its thread asks THEN its face is lit, its arm is up and all of it is in the picture, unlike one at work", () => {
			for (const body of EVERY_BODY) {
				const looks = { body, paint: PARENT.paint };
				const [thread] = threads(1);
				const [asks] = squaresOf(kidsOf(looks, { asking: [thread!], failed: [], atWork: [] }));
				const [works] = squaresOf(kidsOf(looks, { asking: [], failed: [], atWork: [thread!] }));
				const name = body.small.rows.join("\n");

				assert.deepEqual([isLit(works!), isLit(asks!)], [false, true], name);
				const added = [...asks!.keys()].filter((at) => !works!.has(at)).map((at) => at.split(",").map(Number));
				assert.ok(
					added.some(([x, y]) => x! >= 6 && y! <= 1),
					name,
				);
				for (const at of asks!.keys()) {
					const [x, y] = at.split(",").map(Number);
					assert.ok(x! < 11 && y! < 7, name);
				}
			}
		});

		it("GIVEN more threads than fit WHEN the last of them asks THEN it stands first, and only those at work are left out", () => {
			const all = threads(7);

			const kids = kidsOf(PARENT, { asking: [all[6]!], failed: [], atWork: all.slice(0, 6) })!;

			assert.deepEqual(squaresOf(kids).map(isLit), [true, false, false]);
			assert.equal(kids.more, 4);
		});

		it("GIVEN four threads that ask WHEN nothing may move THEN each holds its arm up, and none is caught waving", () => {
			const droids = squaresOf(kidsOf(PARENT, { asking: threads(4), failed: [], atWork: [] }));

			assert.deepEqual(droids.slice(1), [droids[0], droids[0], droids[0]]);
		});

		it("GIVEN a thread that asks while it works WHEN drawn THEN it is there once, and asks", () => {
			const [thread] = threads(1);

			const kids = kidsOf(PARENT, { asking: [thread!], failed: [], atWork: [thread!] })!;

			assert.deepEqual([squaresOf(kids).map(isLit), kids.more], [[true], 0]);
		});
	});

	describe("threads that failed", () => {
		it("GIVEN any body WHEN its thread failed THEN it has one eye left, none of its face is lit, and all of it is in the picture, unlike one at work", () => {
			for (const body of EVERY_BODY) {
				const looks = { body, paint: PARENT.paint };
				const [thread] = threads(1);
				const [failed] = squaresOf(kidsOf(looks, { asking: [], failed: [thread!], atWork: [] }));
				const [works] = squaresOf(kidsOf(looks, { asking: [], failed: [], atWork: [thread!] }));
				const name = body.small.rows.join("\n");

				const eyes = [...failed!].filter(([at, fill]) => at.endsWith(".5") || fill === PARENT.paint.light);
				assert.equal(eyes.length, 1, name);
				assert.notDeepEqual([...failed!.keys()], [...works!.keys()], name);
				for (const at of failed!.keys()) {
					const [x, y] = at.split(",").map(Number);
					assert.ok(x! >= 0 && x! < 12 && y! >= 0 && y! < 7, name);
				}
			}
		});

		it("GIVEN one that asks, one that failed and others at work WHEN drawn THEN they stand in this order, and only those at work are left out", () => {
			const all = threads(7);

			const kids = kidsOf(PARENT, { asking: [all[6]!], failed: [all[5]!], atWork: all.slice(0, 5) })!;

			const grey = (squares: ReadonlyMap<string, string>) =>
				[...squares.values()].every((fill) => fill !== PARENT.paint.main);
			assert.deepEqual(squaresOf(kids).map(isLit), [true, false, false]);
			assert.deepEqual(squaresOf(kids).map(grey), [false, true, false]);
			assert.equal(kids.more, 4);
		});

		it("GIVEN a thread that failed and asks WHEN drawn THEN it is there once, and asks", () => {
			const [thread] = threads(1);

			const kids = kidsOf(PARENT, { asking: [thread!], failed: [thread!], atWork: [] })!;

			assert.deepEqual([squaresOf(kids).map(isLit), kids.more], [[true], 0]);
		});
	});
});

/** The squares of each child from its own upper left, as "x,y", with their colours. What is drawn later covers what was there. */
function squaresOf(kids: ReturnType<typeof kidsOf>): readonly ReadonlyMap<string, string>[] {
	return drawn(kids)
		.split('class="kid"')
		.slice(1)
		.map((kid) => {
			const squares = new Map<string, string>();
			for (const [, outline, fill] of kid.matchAll(/<path d="([^"]*)" fill="([^"]*)"/g))
				for (const [, x, y] of outline!.matchAll(/M([\d.]+) ([\d.]+)/g)) squares.set(`${x},${y}`, fill!);
			return squares;
		});
}

/** Whether its face is lit, which has eight squares or more; two are a droid's eyes. */
function isLit(squares: ReadonlyMap<string, string>): boolean {
	return [...squares.values()].filter((fill) => fill === PARENT.paint.light).length >= 8;
}
