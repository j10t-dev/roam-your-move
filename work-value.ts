import { arr } from "@earendil-works/pi-roam/v1";
import { Work, YourMoveKind } from "./contract.ts";
import { yourMovePlugin } from "./plugin.ts";

/** A list's work as stored, in its order. */
export const WorkValue = yourMovePlugin.thingValue(YourMoveKind, "work", { version: 1, schema: arr(Work), empty: [] });
