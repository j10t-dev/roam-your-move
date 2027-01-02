// A creature's colours.

/** A creature's shades: its body, its darker parts, its eyes and its face, a screen. */
export type Paint = { readonly main: string; readonly deep: string; readonly light: string; readonly face: string };

/** The shades of one colour. */
export function paintOf(lightness: number, chroma: number, hue: number): Paint {
	const at = (l: number, c: number) => `oklch(${l}% ${c} ${hue})`;
	return {
		main: at(lightness, chroma),
		deep: at(lightness - 20, chroma),
		light: at(lightness + 12, chroma / 2),
		// Dark, and still no hole in a dark page.
		face: `oklch(31% ${chroma * 0.4} ${hue})`,
	};
}

/** For those nobody chose a colour for. Far apart, and none near the yellow of a call. */
export const COLOURS: readonly Paint[] = [
	paintOf(80, 0.2, 135),
	paintOf(80, 0.14, 205),
	paintOf(76, 0.17, 345),
	paintOf(72, 0.16, 262),
	paintOf(80, 0.15, 165),
	paintOf(74, 0.17, 300),
	paintOf(86, 0.02, 90),
];
