import { arr } from "@earendil-works/pi-roam/v1";
import { Later, Work, YourMoveKind } from "./contract.ts";
import { yourMovePlugin } from "./plugin.ts";

/** A list's work as stored, in its order. */
export const WorkValue = yourMovePlugin.thingValue(YourMoveKind, "work", { version: 1, schema: arr(Work), empty: [] });

/** A list's questions that the person can't act on yet. */
export const LaterValue = yourMovePlugin.thingValue(YourMoveKind, "later", {
	version: 1,
	schema: arr(Later),
	empty: [],
});
