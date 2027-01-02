import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { bodyUrl, childSvg, childUrl, DOINGS, type Looks, looksOf, workspaceLooks } from "../creature.ts";
import { BODIES, DESIGNS } from "../creature-bodies.ts";
import { COLOURS } from "../creature-paint.ts";
import { rgbOf } from "../film.ts";

const place = (end: number) => `01a2d237-fd7c-733b-8f3e-713dca${end.toString(16).padStart(6, "0")}` as WorkspaceId;

describe("a workspace's creature", () => {
	it("GIVEN many workspaces without one drawn for them WHEN drawn THEN every body and colour is in use, and each keeps its own", () => {
		const places = Array.from({ length: 400 }, (_, n) => place((n * 40_503) % 0xffffff));
		const looks = places.map(looksOf);

		assert.deepEqual(looks, places.map(looksOf));
		assert.equal(new Set(looks.map(({ body }) => body)).size, BODIES.length);
		assert.equal(new Set(looks.map(({ paint }) => paint)).size, COLOURS.length);
	});

	it("GIVEN a chat at work WHEN nothing may move THEN what it does still looks different", () => {
		const still = DOINGS.map((doing) => childSvg(DESIGNS[0]!, doing));
		// The light runs over the lines that writing lets grow: without movement these two are told by the words beside them.
		const told = still.filter((_, at) => DOINGS[at] !== "reading");

		assert.equal(new Set(told).size, told.length);
		assert.equal(still.join("").includes("animation:"), false);
	});

	it("GIVEN each body there is WHEN a workspace has it THEN all of it is in the picture, awake and asleep, and the two differ", () => {
		const all: readonly Looks[] = [...DESIGNS, ...BODIES.map((body) => ({ body, paint: COLOURS[0]! }))];

		for (const looks of all) {
			const pictures = [false, true].map((asleep) => decodeURIComponent(bodyUrl(looks, asleep)));
			for (const drawn of pictures) {
				const [left, top, wide, tall] = /viewBox="([\d ]+)"/.exec(drawn)![1]!.split(" ").map(Number);
				const corners = [...drawn.matchAll(/M(\d+) (\d+)/g)].map(([, x, y]) => ({ x: Number(x), y: Number(y) }));
				assert.ok(
					corners.every(({ x, y }) => x >= left! && x < left! + wide! && y >= top! && y < top! + tall!),
					looks.body.rows.join("\n"),
				);
				assert.doesNotMatch(drawn, /#ffab14/);
			}
			assert.notEqual(pictures[0], pictures[1]);
		}
	});

	it("GIVEN each droid's colours WHEN it stands on Roam's dark page THEN its face is no hole in it, and its eyes stand out from its face", () => {
		const DARK_PAGE = "#1b1b1b";
		const light = (colour: string) => {
			const [red, green, blue] = rgbOf(colour).map((part) => (part / 255) ** 2.2);
			return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
		};
		const contrast = (one: string, other: string) => (light(one) + 0.05) / (light(other) + 0.05);

		for (const { face, light: eyes } of [...DESIGNS.map(({ paint }) => paint), ...COLOURS]) {
			assert.ok(contrast(face, DARK_PAGE) >= 1.1, `${face}: ${contrast(face, DARK_PAGE)}`);
			assert.ok(contrast(eyes, face) >= 7, `${face}: ${contrast(eyes, face)}`);
		}
	});

	it("GIVEN each body there is WHEN read THEN its rows are as wide as they must be", () => {
		for (const { rows, small } of [...DESIGNS.map(({ body }) => body), ...BODIES]) {
			assert.ok(rows.length <= 11 && rows.every((row) => row.length === 12), rows.join("\n"));
			assert.ok(small.rows.length === 7, small.rows.join("\n"));
			assert.ok(
				[...small.rows, ...small.varied].every((row) => row.length === 8),
				small.rows.join("\n"),
			);
		}
	});

	it("GIVEN a workspace's name WHEN it has a creature drawn for it THEN it gets that one, and any other one by its id", () => {
		const named = (name: string) => workspaceLooks(place(1), name);

		assert.equal(
			named("3D printing"),
			DESIGNS.find(({ word }) => word === "printing"),
		);
		assert.equal(
			named("Email"),
			DESIGNS.find(({ word }) => word === "mail"),
		);
		assert.deepEqual(named("Garden"), looksOf(place(1)));
	});

	it("GIVEN a picture's address WHEN put into a style sheet between quotes THEN nothing in it ends the quotes", () => {
		for (const looks of DESIGNS)
			for (const url of [childUrl(looks, "writing", true), bodyUrl(looks, true)])
				assert.ok(/^data:image\/(svg\+xml|png;base64),[^"\\\n]+$/.test(url), url.slice(0, 60));
	});
});
