// A droid's movements as a film of single frames, an animated PNG. A browser wakes only where a film changes; pictures that
// move by style rules it works out again sixty times a second, which cost about three times as much, all day long. Pure:
// written here byte by byte, as all a droid is made of is a few squares in a few colours.

/** What is drawn on: one number of a colour for each point, 0 for nothing. */
export class Sheet {
	readonly wide: number;
	readonly tall: number;
	readonly points: Uint8Array;

	constructor(wide: number, tall: number) {
		this.wide = wide;
		this.tall = tall;
		this.points = new Uint8Array(wide * tall);
	}

	/** Fills a box with `colour`; what is outside the sheet is left out. */
	fill(x: number, y: number, wide: number, tall: number, colour: number): void {
		for (let down = Math.max(0, y); down < Math.min(this.tall, y + tall); down++)
			for (let right = Math.max(0, x); right < Math.min(this.wide, x + wide); right++)
				this.points[down * this.wide + right] = colour;
	}
}

/** How long one step of a film is, in milliseconds. */
export const TICK_MS = 200;

/** The films made last, by what they show: a sidebar asks again with every change in any of its chats. */
const MADE = new Map<string, string>();
/** More than all droids a full list and sidebar show at once: one that is let go while shown is made anew each time. */
const MOST_KEPT = 128;

/** The film that `make` makes, made once for each `key`, which says all it shows. */
export function kept(key: string, make: () => string): string {
	const made = MADE.get(key) ?? make();
	// The one asked for last goes to the end, so that the first is the longest unused.
	MADE.delete(key);
	MADE.set(key, made);
	if (MADE.size > MOST_KEPT) MADE.delete(MADE.keys().next().value!);
	return made;
}

/**
 * The film of `ticks` steps, each drawn by `frame`, over and over, as an address. `colours`: what the numbers on a sheet
 * mean, from 1.
 */
export function filmUrl(ticks: number, colours: readonly Ink[], frame: (tick: number) => Sheet): string {
	const frames: { readonly sheet: Sheet; ticks: number }[] = [];
	for (let tick = 0; tick < ticks; tick++) {
		const sheet = frame(tick);
		const last = frames.at(-1);
		if (last?.sheet.points.every((point, n) => point === sheet.points[n])) last.ticks++;
		else frames.push({ sheet, ticks: 1 });
	}
	const { wide, tall } = frames[0]!.sheet;
	let order = 0;
	const chunks = [
		chunk("IHDR", [...int(wide), ...int(tall), 4, 3, 0, 0, 0]),
		chunk("acTL", [...int(frames.length), ...int(0)]),
		chunk("PLTE", [0, 0, 0, ...colours.flatMap((ink) => ink.slice(0, 3))]),
		// The first colour is nothing at all.
		chunk("tRNS", [0, ...colours.map(([, , , seen = 255]) => seen)]),
		...frames.flatMap(({ sheet, ticks: long }, n) => {
			const control = [...int(order++), ...int(wide), ...int(tall), ...int(0), ...int(0)];
			const shown = chunk("fcTL", [...control, ...short(long * TICK_MS), ...short(1000), 0, 0]);
			const data = stored(rowsOf(sheet));
			return [shown, n === 0 ? chunk("IDAT", data) : chunk("fdAT", [...int(order++), ...data])];
		}),
		chunk("IEND", []),
	];
	const bytes = [137, 80, 78, 71, 13, 10, 26, 10, ...chunks.flat()];
	return `data:image/png;base64,${btoa(bytes.map((byte) => String.fromCharCode(byte)).join(""))}`;
}

/** Two points to a byte, each row after a 0: nothing is foretold from the row before. */
function rowsOf({ wide, tall, points }: Sheet): number[] {
	const bytes: number[] = [];
	for (let y = 0; y < tall; y++) {
		bytes.push(0);
		for (let x = 0; x < wide; x += 2)
			bytes.push((points[y * wide + x]! << 4) | (x + 1 < wide ? points[y * wide + x + 1]! : 0));
	}
	return bytes;
}

/** `bytes` as zlib takes them, not made smaller. */
function stored(bytes: readonly number[]): number[] {
	if (bytes.length > 0xffff) throw new Error("a film's frame is too large");
	const [low, high] = [bytes.length & 255, bytes.length >> 8];
	let a = 1;
	let b = 0;
	for (const byte of bytes) {
		a = (a + byte) % 65521;
		b = (b + a) % 65521;
	}
	return [0x78, 1, 1, low, high, low ^ 255, high ^ 255, ...bytes, ...short(b), ...short(a)];
}

function chunk(name: string, data: readonly number[]): number[] {
	const named = [...[...name].map((letter) => letter.charCodeAt(0)), ...data];
	let crc = -1;
	for (const byte of named) {
		crc ^= byte;
		for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
	}
	return [...int(data.length), ...named, ...int(~crc)];
}

const int = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const short = (n: number) => [(n >>> 8) & 255, n & 255];

/** Red, green and blue, 0 to 255. */
export type Rgb = readonly [number, number, number];
/** A colour of a film; the fourth number is how much of it is seen, 255 for all. */
export type Ink = Rgb | readonly [number, number, number, number];

/** A colour as `creature-paint.ts` writes them, `#rrggbb` or `oklch(l% c h)`, cut to what a screen shows as browsers do. */
export function rgbOf(colour: string): Rgb {
	const hex = /^#(..)(..)(..)$/.exec(colour);
	if (hex !== null) return [1, 2, 3].map((n) => Number.parseInt(hex[n]!, 16)) as unknown as Rgb;
	const [l, c, h] = /^oklch\(([\d.]+)% ([\d.]+) ([\d.]+)\)$/.exec(colour)!.slice(1).map(Number) as [
		number,
		number,
		number,
	];
	const [a, b] = [c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)];
	const light = l / 100;
	const long = (light + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const middle = (light - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const small = (light - 0.0894841775 * a - 1.291485548 * b) ** 3;
	const shown = (linear: number) => {
		const cut = Math.min(1, Math.max(0, linear));
		return Math.round(255 * (cut <= 0.0031308 ? 12.92 * cut : 1.055 * cut ** (1 / 2.4) - 0.055));
	};
	return [
		shown(4.0767416621 * long - 3.3077115913 * middle + 0.2309699292 * small),
		shown(-1.2684380046 * long + 2.6097574011 * middle - 0.3413193965 * small),
		shown(-0.0041960863 * long - 0.7034186147 * middle + 1.707614701 * small),
	];
}
