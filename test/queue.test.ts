import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { afterMove, moveIn, type QueuePart, queueOf } from "../queue.ts";

const part = (...ids: string[]): QueuePart => ({ ids, away: new Set(), ranks: {} });
const without = (one: QueuePart, ...away: string[]): QueuePart => ({ ...one, away: new Set(away) });
const SHOP = part("s1", "s2", "s3");
const PRINT = part("p1", "p2");
const MAIL = part("m1");
const ids = (parts: readonly QueuePart[]) => queueOf(parts).map(({ id }) => id);

const moved = (parts: readonly QueuePart[], from: number, to: number) => afterMove(parts, moveIn(parts, from, to)!);

describe("the queue over all workspaces", () => {
	it("GIVEN three workspaces WHEN nobody moved anything THEN they take turns", () => {
		assert.deepEqual(ids([SHOP, PRINT, MAIL]), ["s1", "p1", "m1", "s2", "p2", "s3"]);
	});

	for (const { from, to, queue } of [
		{ from: 5, to: 0, queue: ["s3", "s1", "p1", "m1", "s2", "p2"] },
		{ from: 0, to: 5, queue: ["p1", "m1", "s2", "p2", "s3", "s1"] },
		{ from: 4, to: 1, queue: ["s1", "p2", "p1", "m1", "s2", "s3"] },
	])
		it(`GIVEN the queue WHEN the piece at ${from} is moved to ${to} THEN it is there`, () => {
			assert.deepEqual(ids(moved([SHOP, PRINT, MAIL], from, to)), queue);
		});

	it("GIVEN a moved piece WHEN new work comes in THEN it stays ahead of what it was put before, and its workspace has it so too", () => {
		const parts = moved([SHOP, PRINT, MAIL], 5, 0);
		assert.deepEqual(parts[0]!.ids, ["s3", "s1", "s2"]);

		const more = parts.map((one, at) => (at === 1 ? { ...one, ids: [...one.ids, "p3"] } : one));

		assert.deepEqual(ids(more), ["s3", "s1", "p1", "m1", "s2", "p2", "p3"]);
	});

	it("GIVEN a piece moved one place down and back WHEN looked at THEN the order is as it was", () => {
		const down = moved([SHOP, PRINT, MAIL], 1, 2);
		assert.deepEqual(ids(down), ["s1", "m1", "p1", "s2", "p2", "s3"]);

		assert.deepEqual(ids(moved(down, 2, 1)), ["s1", "p1", "m1", "s2", "p2", "s3"]);
	});

	it("GIVEN a piece that is asked about WHEN another is placed and it comes back THEN it stands below what was placed", () => {
		const asked = [SHOP, without(PRINT, "p1"), MAIL];
		assert.deepEqual(ids(asked), ["s1", "p2", "m1", "s2", "s3"]);

		const placed = moved(asked, 4, 1);
		assert.deepEqual(ids(placed), ["s1", "s3", "p2", "m1", "s2"]);

		const back = placed.map((one) => without(one));
		assert.deepEqual(ids(back).slice(0, 2), ["s1", "s3"]);
		assert.ok(ids(back).includes("p1"));
	});

	it("GIVEN an order of the person's WHEN an agent puts new work before other THEN it stands right before that", () => {
		const [shop, print, mail] = moved([SHOP, PRINT, MAIL], 5, 0);
		const more = { ...print!, ids: ["new", ...print!.ids] };

		assert.deepEqual(ids([shop!, more, mail!]), ["s3", "s1", "new", "p1", "m1", "s2", "p2"]);
	});

	it("GIVEN a piece WHEN moved to where it is THEN nothing changes", () => {
		assert.equal(moveIn([SHOP], 1, 1), undefined);
	});
});
