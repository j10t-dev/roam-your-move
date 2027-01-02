import { arr, map, num, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { Later, Question, Said, SaidLine, Shown, Size, Snooze, Work, WorkId, YourMoveKind } from "./contract.ts";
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

/** The places each person gave the work of a list in their queue over all workspaces. */
export const RanksValue = yourMovePlugin.thingValue(YourMoveKind, "ranks", {
	version: 1,
	schema: map(map(num())),
	empty: {},
});

/** The work the person added that the coordinator was told of. */
export const ToldValue = yourMovePlugin.thingValue(YourMoveKind, "told", {
	version: 1,
	schema: arr(WorkId),
	empty: [],
});

/** What a piece of work shows once its row is opened, by its id. Apart from the work, whose stored form stays as it was. */
export const ShowsValue = yourMovePlugin.thingValue(YourMoveKind, "shows", {
	version: 1,
	schema: map(Shown),
	empty: {},
});

/** What the agent of each chat at work said of it last in its present job, by session. */
export const SaidLinesValue = yourMovePlugin.thingValue(YourMoveKind, "said-lines", {
	version: 1,
	schema: map(SaidLine),
	empty: {},
});

/** The one workspace a piece of work is made for, by the work's id. */
export const MadeForValue = yourMovePlugin.thingValue(YourMoveKind, "made-for", {
	version: 1,
	schema: map(WorkspaceId),
	empty: {},
});

/** How much each question about the work of a list asks of the person, by its id. Some may be over. */
export const SizesValue = yourMovePlugin.thingValue(YourMoveKind, "sizes", {
	version: 1,
	schema: map(Size),
	empty: {},
});
