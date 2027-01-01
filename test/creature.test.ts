import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SessionId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { bodyUrl, creatureSvg, creatureUrl, DOINGS, looksOf, type Pose } from "../creature.ts";

const session = (end: string) => `01a2d237-fd7c-733b-8f3e-713dca${end}` as SessionId;
const POSES: readonly Pose[] = [...DOINGS, "asks", "failed", "finished", "resting"];

describe("a chat's creature", () => {
	it("GIVEN many chats WHEN drawn THEN every body and colour is in use, and each chat keeps its own", () => {
		const chats = Array.from({ length: 400 }, (_, n) =>
			session((n * 40_503).toString(16).padStart(6, "0").slice(-6)),
		);
		const looks = chats.map(looksOf);

		assert.deepEqual(looks, chats.map(looksOf));
		assert.equal(new Set(looks.map(({ body }) => body)).size, 8);
		assert.equal(new Set(looks.map(({ colour }) => colour)).size, 7);
	});

	it("GIVEN something that is no chat's id WHEN drawn THEN there is still a creature", () => {
		assert.match(creatureSvg("shelf-thread" as SessionId, "resting", false), /^<svg/);
	});

	it("GIVEN one chat WHEN nothing may move THEN each way it stands still looks different", () => {
		const still = POSES.map((pose) => creatureSvg(session("000001"), pose, false));
		// The light runs over the lines that writing lets grow: without movement these two are told by the words beside them.
		const told = still.filter((_, at) => POSES[at] !== "reading");

		assert.equal(new Set(told).size, told.length);
		assert.equal(still.join("").includes("animation:"), false);
	});

	it("GIVEN all ways to stand WHEN drawn THEN only a failure is red, and only a call amber", () => {
		const having = (colour: string) =>
			POSES.filter((pose) => creatureSvg(session("000001"), pose, true).includes(colour));

		assert.deepEqual([having("#ff5a52"), having("#ffab14")], [["failed"], ["asks"]]);
	});

	it("GIVEN a workspace WHEN its creature is drawn THEN all of it is in the picture, without the colours of a call or a failure", () => {
		for (const end of Array.from({ length: 8 }, (_, n) => n.toString(16).padStart(6, "0"))) {
			const drawn = decodeURIComponent(bodyUrl(session(end) as string as WorkspaceId));
			const [left, top, wide, tall] = /viewBox="([\d ]+)"/.exec(drawn)![1]!.split(" ").map(Number);
			const corners = [...drawn.matchAll(/M(\d+) (\d+)/g)].map(([, x, y]) => ({ x: Number(x), y: Number(y) }));

			assert.ok(
				corners.every(({ x, y }) => x >= left! && x < left! + wide! && y >= top! && y < top! + tall!),
				end,
			);
			assert.doesNotMatch(drawn, /#ffab14|#ff5a52/);
		}
	});

	it("GIVEN a picture's address WHEN put into a style sheet between quotes THEN nothing in it ends the quotes", () => {
		for (const pose of POSES)
			assert.match(creatureUrl(session("0000ff"), pose, true), /^data:image\/svg\+xml,[^"\\\n]+$/);
	});
});
