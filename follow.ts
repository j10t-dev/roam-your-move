// On a wide screen the list goes along when a row leads to another chat: it opens beside that one too. On a phone it would
// cover the chat; there the button at the top leads back to it.

import type { SessionId } from "@earendil-works/pi-roam/v1";

const WIDE = "(min-width: 60rem)";
/** A chat that hasn't come by then was left again on the way. */
const WITHIN_MS = 10_000;

let next: { readonly session: SessionId; readonly at: number } | undefined;

/** Has the list go along to `session`, where there is room for both. In that chat already, it stays where it is. */
export function goAlongTo(session: SessionId): void {
	const isThere = location.pathname.includes(`/${session}`);
	next = matchMedia(WIDE).matches && !isThere ? { session, at: Date.now() } : undefined;
}

/** Whether the list was to go along to `session`; asked again, it isn't. */
export function goesAlongTo(session: SessionId): boolean {
	if (next?.session !== session) return false;
	const isInTime = Date.now() - next.at < WITHIN_MS;
	next = undefined;
	return isInTime;
}

/**
 * Opens the list by `open` and returns to the address the row led to. Roam's address names one thing in view: opened last,
 * the list would take it from the question. The chat's tabs keep the list all the same.
 */
export function openBeside(open: () => void): void {
	const led = location.href;
	open();
	const began = performance.now();
	const comeBack = (): void => {
		if (location.href !== led) history.back();
		else if (performance.now() - began < 1_000) requestAnimationFrame(comeBack);
	};
	requestAnimationFrame(comeBack);
}
