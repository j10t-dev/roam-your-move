/**
 * Whether a key pressed in a text box sends what is in it, as in Roam's own message box: Enter, but on a touch screen it
 * adds a line, and Shift+Enter always does. An input method's keys are its own (229: Safari can report the one that ends a
 * composition without `isComposing`).
 */
export function isSendKey(event: globalThis.KeyboardEvent): boolean {
	if (event.key !== "Enter" || event.shiftKey || event.altKey) return false;
	if (event.isComposing || event.keyCode === 229) return false;
	return event.ctrlKey || event.metaKey || !matchMedia("(pointer: coarse)").matches;
}
