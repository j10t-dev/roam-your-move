import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { crc32, inflateSync } from "node:zlib";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import { atWorkUrl, childUrl, DOINGS, variedOf, waitingUrl } from "../creature.ts";
import { DESIGNS } from "../creature-bodies.ts";
import { filmUrl, kept, rgbOf, Sheet } from "../film.ts";
import { kidsOf } from "../kids.ts";

const SESSION = "01a2d237-1111-733b-8f3e-713dca000001" as SessionId;

/** The chunks of a film, as any reader of PNGs takes them. */
function read(url: string) {
	const bytes = Buffer.from(url.slice("data:image/png;base64,".length), "base64");
	const chunks: { readonly name: string; readonly data: Buffer }[] = [];
	for (let at = 8; at < bytes.length; ) {
		const long = bytes.readUInt32BE(at);
		const named = bytes.subarray(at + 4, at + 8 + long);
		assert.equal(bytes.readUInt32BE(at + 8 + long), crc32(named), "a chunk's sum");
		chunks.push({ name: named.toString("latin1", 0, 4), data: named.subarray(4) });
		at += 12 + long;
	}
	return chunks;
}

describe("a film", () => {
	it("GIVEN steps of which some are alike WHEN written THEN only what changes is a frame, as long as it stays", () => {
		const url = filmUrl(4, [[255, 0, 0]], (tick) => {
			const sheet = new Sheet(3, 2);
			if (tick === 3) sheet.fill(1, 1, 1, 1, 1);
			return sheet;
		});

		const chunks = read(url);
		const times = chunks.filter(({ name }) => name === "fcTL").map(({ data }) => data.readUInt16BE(20));
		assert.deepEqual(times, [600, 200]);
		const second = chunks.find(({ name }) => name === "fdAT")!.data.subarray(4);
		assert.deepEqual([...inflateSync(second)], [0, 0, 0, 0, 0x01, 0]);
	});

	it("GIVEN each drawn droid and its children WHEN filmed THEN the film can be read, lasts 14 seconds and is no larger than a small picture", () => {
		const threads = ["000001", "000002", "000003", "000004"].map(
			(end) => `01a2d237-1111-733b-8f3e-713dca${end}` as SessionId,
		);
		for (const looks of DESIGNS)
			for (const url of [
				atWorkUrl(looks, [], "light"),
				atWorkUrl(looks, [], "dark"),
				kidsOf(looks, { asking: [], failed: [], atWork: threads })!.picture(true),
				kidsOf(looks, { asking: threads, failed: [], atWork: [] })!.picture(true),
				kidsOf(looks, { asking: [], failed: threads, atWork: [] })!.picture(true),
			]) {
				const chunks = read(url);
				const order = chunks
					.filter(({ name }) => name === "fcTL" || name === "fdAT")
					.map(({ data }) => data.readUInt32BE(0));
				assert.deepEqual(order, [...order.keys()], looks.word);
				const long = chunks
					.filter(({ name }) => name === "fcTL")
					.reduce((sum, { data }) => sum + data.readUInt16BE(20), 0);
				assert.equal(long, 14_000, looks.word);
				for (const { name, data } of chunks) if (name === "IDAT") inflateSync(data);
				assert.ok(url.length < 90_000, `${looks.word}: ${url.length}`);
			}
	});

	it("GIVEN a thread that asks WHEN filmed THEN it waves now and then, and stands still for seconds between", () => {
		const thread = "01a2d237-1111-733b-8f3e-713dca000001" as SessionId;
		for (const looks of DESIGNS) {
			const times = read(kidsOf(looks, { asking: [thread], failed: [], atWork: [] })!.picture(true))
				.filter(({ name }) => name === "fcTL")
				.map(({ data }) => data.readUInt16BE(20));

			assert.ok(times.length >= 6 && Math.max(...times) >= 2_400, `${looks.word}: ${times}`);
		}
	});

	it("GIVEN a thread that failed WHEN filmed THEN its one eye flickers, and it doesn't bob as one at work", () => {
		const frames = (threads: Partial<Parameters<typeof kidsOf>[1]>, looks: (typeof DESIGNS)[number]) =>
			read(kidsOf(looks, { asking: [], failed: [], atWork: [], ...threads })!.picture(true)).filter(
				({ name }) => name === "fcTL",
			).length;
		for (const looks of DESIGNS.filter(({ word }) => word !== "workshop")) {
			const failed = frames({ failed: [SESSION] }, looks);

			assert.ok(failed > 1 && failed < 10 && frames({ atWork: [SESSION] }, looks) > 20, `${looks.word}: ${failed}`);
		}
	});

	it("GIVEN many chats at work in one list WHEN filmed THEN they don't all move in step", () => {
		const chats = Array.from(
			{ length: 30 },
			(_, n) => `01a2d237-1111-733b-8f3e-713dca${(n * 7919).toString(16).padStart(6, "0")}` as SessionId,
		);
		const [looks] = DESIGNS;
		const alike = chats.filter((session) => variedOf(looks!.body, session) === variedOf(looks!.body, chats[0]!));

		assert.ok(new Set(alike.map((session) => childUrl({ looks: looks!, session }, "running", true))).size > 1);
	});

	it("GIVEN a droid that waits WHEN filmed THEN it looks up, and now and then at the reader", () => {
		for (const looks of DESIGNS) {
			const times = read(waitingUrl(looks, true))
				.filter(({ name }) => name === "fcTL")
				.map(({ data }) => data.readUInt16BE(20));

			assert.ok(times.length >= 3, `${looks.word}: ${times}`);
		}
	});

	it("GIVEN a chat at work in the list WHEN filmed THEN each thing it may do is another film, and a short one", () => {
		for (const looks of DESIGNS) {
			const films = DOINGS.map((doing) => childUrl({ looks, session: SESSION }, doing, true));

			assert.equal(new Set(films).size, DOINGS.length);
			for (const film of films) {
				const long = read(film)
					.filter(({ name }) => name === "fcTL")
					.reduce((sum, { data }) => sum + data.readUInt16BE(20), 0);
				assert.ok(long >= 8_000 && long <= 21_000, `${long}`);
				assert.ok(film.length < 60_000, `${film.length}`);
			}
		}
	});

	it("GIVEN the same droid asked for again WHEN it was made before THEN it isn't made anew, and old ones are let go", () => {
		let made = 0;
		const make = () => `${made++}`;

		assert.deepEqual([kept("a", make), kept("a", make)], ["0", "0"]);
		for (let n = 0; n < 200; n++) kept(`other ${n}`, make);
		assert.equal(kept("a", make), "201");
	});

	it("GIVEN colours as they are written WHEN turned into light THEN they are what a browser shows", () => {
		assert.deepEqual(rgbOf("#fa6831"), [250, 104, 49]);
		const near = rgbOf("oklch(80% 0.2 135)").map((value, n) => Math.abs(value - [129, 217, 67][n]!));
		assert.ok(Math.max(...near) <= 2, `${rgbOf("oklch(80% 0.2 135)")}`);
	});
});
