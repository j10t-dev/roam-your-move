import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SessionId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { kidsOf, MOST_KIDS } from "../kids.ts";

const place = (body: number) => `01a2d237-0000-733b-8f3e-713dca${body.toString(16).padStart(6, "0")}` as WorkspaceId;
const threads = (many: number) =>
	Array.from(
		{ length: many },
		(_, n) => `01a2d237-1111-733b-8f3e-713dca${(n * 7919).toString(16).padStart(6, "0")}` as SessionId,
	);
const drawn = (kids: ReturnType<typeof kidsOf>) => decodeURIComponent(kids!.picture(false));

describe("the children of a workspace's creature", () => {
	it("GIVEN no thread at work WHEN asked for THEN there are none", () => {
		assert.equal(kidsOf(place(0), []), undefined);
	});

	it("GIVEN fifty threads at work WHEN drawn THEN a few stand there and the rest are a number, in no more room", () => {
		const few = kidsOf(place(0), threads(MOST_KIDS))!;
		const many = kidsOf(place(0), threads(50))!;

		assert.deepEqual([few.more, many.more], [0, 51 - MOST_KIDS]);
		assert.ok(many.width < few.width);
		assert.equal(drawn(many).match(/class="kid"/g)?.length, MOST_KIDS - 1);
	});

	it("GIVEN the same threads in another order WHEN drawn THEN none changes places", () => {
		const some = threads(3);

		assert.equal(drawn(kidsOf(place(1), some)), drawn(kidsOf(place(1), [...some].reverse())));
	});

	it("GIVEN any body WHEN its children are drawn THEN every cell is in the picture, and not all look the same", () => {
		for (let body = 0; body < 8; body++) {
			const picture = drawn(kidsOf(place(body), threads(4)));
			for (const [, x, y] of picture.matchAll(/M(\d+) (\d+)/g)) assert.ok(Number(x) < 8 && Number(y) < 7, `${body}`);
			const kids = picture
				.split('class="kid"')
				.slice(1)
				.map((kid) => kid.slice(kid.indexOf("<path"), kid.indexOf("</g>")));
			assert.ok(new Set(kids).size > 1, `${body}`);
		}
	});
});
