import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SessionId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
	bodyUrl,
	childSvg,
	childUrl,
	coloursOf,
	DOINGS,
	DOT_INKS,
	type Looks,
	looksOf,
	waitingUrl,
	workspaceLooks,
} from "../creature.ts";
import { BODIES, DESIGNS } from "../creature-bodies.ts";
import { COLOURS } from "../creature-paint.ts";
import { rgbOf } from "../film.ts";

const SESSION = "01a2d237-1111-733b-8f3e-713dca000001" as SessionId;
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
			const pictures = (["awake", "asleep"] as const).map((how) => decodeURIComponent(bodyUrl(looks, how)));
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
		for (const { face, light: eyes } of [...DESIGNS.map(({ paint }) => paint), ...COLOURS]) {
			assert.ok(contrast(face, PAGES.dark) >= 1.1, `${face}: ${contrast(face, PAGES.dark)}`);
			assert.ok(contrast(eyes, face) >= 7, `${face}: ${contrast(eyes, face)}`);
		}
	});

	it("GIVEN each droid's colours WHEN its dots jump about it on a light and on a dark page THEN both are seen, and differ", () => {
		for (const paint of [...DESIGNS.map(({ paint }) => paint), ...COLOURS])
			for (const page of ["light", "dark"] as const) {
				const [first, second] = DOT_INKS[page].map((ink) => coloursOf(paint)[ink]);

				for (const dot of [first!, second!])
					assert.ok(contrast(dot, PAGES[page]) >= 1.4, `${dot} on ${page}: ${contrast(dot, PAGES[page])}`);
				assert.ok(contrast(first!, second!) >= 1.2, `${first} and ${second}`);
			}
	});

	it("GIVEN a workspace's chats WHEN at work THEN each has a small thing of its own in the same colours, and keeps it", () => {
		const chats = Array.from({ length: 40 }, (_, n) => place(n * 7_919) as unknown as SessionId);
		for (const looks of [...DESIGNS, ...BODIES.map((body) => ({ body, paint: COLOURS[0]! }))]) {
			const drawn = (session: SessionId) => decodeURIComponent(childUrl({ looks, session }, "writing", false));
			const pictures = chats.map(drawn);

			assert.deepEqual(pictures, chats.map(drawn));
			assert.ok(new Set(pictures).size >= 3, looks.body.rows.join("\n"));
			const colours = new Set(pictures.flatMap((picture) => picture.match(/fill="[^"]+"/g)));
			assert.ok(colours.size <= 4, `${[...colours]}`);
		}
	});

	it("GIVEN any droid WHEN it waits THEN it is awake, and its eyes are higher than when it looks at the reader", () => {
		for (const looks of [...DESIGNS, ...BODIES.map((body) => ({ body, paint: COLOURS[0]! }))]) {
			const [awake, waits] = [bodyUrl(looks, "awake"), waitingUrl(looks, false)].map(decodeURIComponent);
			const eyes = (picture: string) =>
				Number(
					new RegExp(`M\\d+ (\\d+)[^"]*" fill="${looks.paint.light.replace(/[()%.]/g, "\\$&")}"`).exec(
						picture,
					)![1],
				);

			assert.doesNotMatch(waits!, /opacity/);
			assert.equal(eyes(waits!), eyes(awake!) - 1, looks.body.rows.join("\n"));
		}
	});

	it("GIVEN each body there is WHEN read THEN its rows are as wide as they must be", () => {
		for (const { rows, small, varied } of [...DESIGNS.map(({ body }) => body), ...BODIES]) {
			assert.ok(rows.length <= 11 && rows.every((row) => row.length === 12), rows.join("\n"));
			assert.ok(small.rows.length === 7, small.rows.join("\n"));
			assert.ok(
				[...small.rows, ...varied.flatMap((own) => Object.values(own.small))].every((row) => row.length === 8),
				small.rows.join("\n"),
			);
			assert.ok(
				varied.flatMap((own) => Object.values(own.large)).every((row) => row.length === 12),
				rows.join("\n"),
			);
			const broken = small.broken?.rows ?? small.rows;
			assert.ok(broken.length === 7 && broken.every((row) => row.length === broken[0]!.length), broken.join("\n"));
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
			for (const url of [childUrl({ looks, session: SESSION }, "writing", true), bodyUrl(looks, "asleep")])
				assert.ok(/^data:image\/(svg\+xml|png;base64),[^"\\\n]+$/.test(url), url.slice(0, 60));
	});
});

/** Roam's own pages. */
const PAGES = { light: "#fcfcfc", dark: "#1b1b1b" } as const;

/** How far apart two colours are in brightness: 1 for none, 21 for black and white. */
function contrast(one: string, other: string): number {
	const [darker, lighter] = [one, other].map(brightnessOf).sort((a, b) => a - b) as [number, number];
	return (lighter + 0.05) / (darker + 0.05);
}

function brightnessOf(colour: string): number {
	const [red, green, blue] = rgbOf(colour).map((part) => (part / 255) ** 2.2);
	return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
}
