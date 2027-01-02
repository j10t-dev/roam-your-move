import { arr, EpochMs, map } from "@earendil-works/pi-roam/v1";
import { Later, News, Question, Said, Snooze, Work, YourMoveKind } from "./contract.ts";
import { yourMovePlugin } from "./plugin.ts";

/** A list's work as stored, in its order. */
export const WorkValue = yourMovePlugin.thingValue(YourMoveKind, "work", { version: 1, schema: arr(Work), empty: [] });

/** A list's questions that the person can't act on yet. */
export const LaterValue = yourMovePlugin.thingValue(YourMoveKind, "later", {
	version: 1,
	schema: arr(Later),
	empty: [],
});

/** The open questions asked beside a list that are something to try. */
export const TriesValue = yourMovePlugin.thingValue(YourMoveKind, "tries", {
	version: 1,
	schema: arr(Question),
	empty: [],
});

/** What the person answered last about the work of a list. */
export const SaidValue = yourMovePlugin.thingValue(YourMoveKind, "said", { version: 1, schema: arr(Said), empty: [] });

/** What the person put off on a list. */
export const SnoozesValue = yourMovePlugin.thingValue(YourMoveKind, "snoozes", {
	version: 1,
	schema: arr(Snooze),
	empty: [],
});

/** What agents finished on a list, the last one last. */
export const NewsValue = yourMovePlugin.thingValue(YourMoveKind, "news", { version: 1, schema: arr(News), empty: [] });

/** Up to when each person has seen the news of a list. */
export const SeenValue = yourMovePlugin.thingValue(YourMoveKind, "seen", {
	version: 1,
	schema: map(EpochMs),
	empty: {},
});
