// The Your move kind: where it is added, every chat at and below that place shows the list, and agents there ask through
// it. It holds nothing: what it shows is read from the threads themselves.

import { admin, EpochMs, editor, type IdOf, NO_TIME, obj, str, viewer } from "@earendil-works/pi-roam/v1";
import { messages } from "./messages.ts";
import { yourMovePlugin } from "./plugin.ts";

// For translations.
export { messages } from "./messages.ts";

/** The list as a page of its own, which is what opening it by its id shows. */
export const YourMoveView = yourMovePlugin.view("page");

/** Your move in a place. */
export const YourMoveKind = yourMovePlugin.thing("list", {
	version: 1,
	override: true,
	make: { atLeast: { people: editor, agents: admin } },
	state: {},
	methods: {},
	ticks: { read: { label: messages.message("tickRead"), gives: [], atLeast: viewer } },
	input: obj({}),
});

/** Up to when a failed thread was settled as it is: one that fails after it was settled is the person's move again. */
export const SettledAsFailed = yourMovePlugin.mark("settled-as-failed", EpochMs, NO_TIME);

/** A Your move's id. */
export type YourMoveId = IdOf<typeof YourMoveKind>;
/** See `YourMoveId`. */
export const YourMoveId = str<YourMoveId>();
