// Which workspace the box for adding adds to, before the person says so: that of the chat the list stands beside, and on
// the list's own page the one they chose last, which this browser keeps.

const KEY = "j10t.your-move.add-to";

/** The list chosen last in this browser. */
export function lastAddTo(): string | undefined {
	try {
		return localStorage.getItem(KEY) ?? undefined;
	} catch {
		// Without storage it begins with the first.
		return undefined;
	}
}

/** Keeps `list` as the one chosen last. */
export function keepAddTo(list: string): void {
	try {
		localStorage.setItem(KEY, list);
	} catch {
		// Kept for as long as the page is open, then.
	}
}
