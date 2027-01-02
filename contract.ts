// The Your move kind: where it is added, every chat at and below that place shows the list, and agents there ask through
// it. It holds the work: what there is to do, in order. How a piece of work stands now is read from the chats that do it
// and from the question asked about it, never stored.

import {
	admin,
	arr,
	bool,
	EpochMs,
	editor,
	type IdOf,
	int,
	lit,
	map,
	method,
	nul,
	num,
	obj,
	oneOf,
	opt,
	participant,
	type RequestId,
	SessionId,
	type Static,
	str,
	ThingId,
	union,
	viewer,
	WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { DOINGS } from "./creature.ts";
import { messages } from "./messages.ts";
import { yourMovePlugin } from "./plugin.ts";

// For translations.
export { messages } from "./messages.ts";

/** The most pieces of work a list holds, done ones among them. */
export const WORK_MAX = 500;
/** The most chats that do one piece of work. */
const CHATS_MAX = 20;

/** A short name agents call a piece of work by, as `photo-marks`; never changed. */
export const WorkId = str({ min: 1, max: 60, pattern: "^[a-z0-9][a-z0-9-]*$" });
const Title = str({ min: 1, max: 200 });
const Note = str({ max: 8_000 });
/** A question's id, as `ask` answers it. */
export const Question = str<RequestId>();

/**
 * What a person or the coordinator decided about a piece of work. `in-use`: it is live, and the person is to say whether
 * it is good. `done`: `by` the person, who said so, or an agent, where there was nothing for them to see.
 */
export const Standing = union([
	obj({ kind: lit("open") }),
	obj({ kind: lit("waiting"), for: Title }),
	obj({ kind: lit("parked") }),
	obj({ kind: lit("in-use") }),
	obj({ kind: lit("done"), by: oneOf("person", "agent"), at: EpochMs }),
]);
/** See `Standing`. */
export type Standing = Static<typeof Standing>;

/** A widget, and where it is. */
export const Shown = obj({ workspace: WorkspaceId, thing: ThingId });
/** See `Shown`. */
export type Shown = Static<typeof Shown>;

const workFields = {
	id: WorkId,
	title: Title,
	note: Note,
	standing: Standing,
	/** The chats that do it. */
	chats: arr(SessionId, { max: CHATS_MAX }),
	/** The questions asked about it, each until its answer is taken in. */
	questions: arr(Question),
};
/** A piece of work, under the name the person uses for it. */
export const Work = obj(workFields);
/** See `Work`. */
export type Work = Static<typeof Work>;

/** What a chat was last seen doing, and when. */
export const SeenDoing = obj({ doing: oneOf(...DOINGS), at: EpochMs });
/** See `SeenDoing`. */
export type SeenDoing = Static<typeof SeenDoing>;

/** What a chat's agent said of its work, and when. */
export const SaidLine = obj({ line: str({ max: 300 }), at: EpochMs });
/** See `SaidLine`. */
export type SaidLine = Static<typeof SaidLine>;

/** What a chat was last seen doing, and when; `note`: what its agent said in its present job. */
export const Step = obj({ doing: oneOf(...DOINGS), at: EpochMs, note: opt(SaidLine) });
/** See `Step`. */
export type Step = Static<typeof Step>;

/** How much a question asks of the person: 1 little, 3 much. */
export const Size = union([lit(1), lit(2), lit(3)]);
/** See `Size`. */
export type Size = Static<typeof Size>;

/** What has to be so before a question can be acted on, as "Plate F is printed". */
export const Until = str({ min: 1, max: 80 });
/** A question the person can't act on yet. */
export const Later = obj({
	question: Question,
	/** When it is theirs, whether or not its agent said so by then. */
	at: EpochMs,
	until: Until,
});
/** See `Later`. */
export type Later = Static<typeof Later>;

/** What a snooze is of. */
export const SnoozeOf = union([
	obj({ kind: lit("work"), id: WorkId }),
	obj({ kind: lit("chat"), session: SessionId }),
	obj({ kind: lit("question"), question: Question }),
]);
/** See `SnoozeOf`. */
export type SnoozeOf = Static<typeof SnoozeOf>;
/** What the person put off themselves: nothing of it calls them before `until`. */
export const Snooze = obj({ of: SnoozeOf, until: EpochMs });
/** See `Snooze`. */
export type Snooze = Static<typeof Snooze>;

/** What the person answered last about a piece of work: the first line of it. */
export const Said = obj({ work: WorkId, words: str({ max: 200 }), at: EpochMs });
/** See `Said`. */
export type Said = Static<typeof Said>;

/** What may be asked of a piece of work's standing: when it was done, the server says. */
export const NewStanding = oneOf("open", "parked", "in-use", "done");

/** A change of one piece of work: only what is given. One whose `id` is new is added, and needs a `title`. */
export const WorkChange = obj({
	id: WorkId,
	title: opt(Title),
	note: opt(Note),
	standing: opt(NewStanding),
	/** Puts it on hold until this is there. */
	waitsFor: opt(Title),
	chats: opt(arr(SessionId, { max: CHATS_MAX })),
	/** A question that is about this, and then about no other work. */
	question: opt(Question),
	/** How much `question` asks of the person. */
	size: opt(Size),
	/** A widget that shows the thing once its row is opened; `null`: none any more. */
	shows: opt(union([ThingId, nul()])),
	/** The one workspace it is made for; `null`: for all. */
	for: opt(union([WorkspaceId, nul()])),
	/** Moves it right before or after another. */
	before: opt(WorkId),
	after: opt(WorkId),
});
/** See `WorkChange`. */
export type WorkChange = Static<typeof WorkChange>;

/** A piece of work with how it stands now, as agents read it. */
export const WorkNow = obj({
	...workFields,
	/** The one workspace it is made for. */
	for: opt(WorkspaceId),
	/** Until when the person has put it off. */
	snoozedUntil: opt(EpochMs),
	now: oneOf(
		"your turn",
		"asked later",
		"snoozed",
		"coming up",
		"failed",
		"being worked on",
		"nobody is on it",
		"waiting",
		"parked",
		"in use",
		"done",
	),
});
/** See `WorkNow`. */
export type WorkNow = Static<typeof WorkNow>;

/** The list as a page of its own, which is what opening it by its id shows. */
export const YourMoveView = yourMovePlugin.view("page");

/** Your move in a place. open-tabs knows the kind by this name: tell it before it is renamed. */
export const YourMoveKind = yourMovePlugin.thing("list", {
	// Version 1 held nothing, 2 no doings, 3 no questions for later, 4 no time of a doing, 5 no answers, 6 no snoozes, 7 no news, 8 had them, 9 no ranks and nothing told, 10 no `wantAtWork`, 12 not whom work is for, 13 no sizes. Nothing but this plugin holds the kind, so none is
	// served to older holders.
	version: 14,
	// One in a place. It is beside the chats below that place, so a chat itself can't have one.
	override: true,
	appliesOnlyBelow: true,
	make: { atLeast: { people: editor, agents: admin } },
	state: {
		/** The work in the order it is to be done, done work among it. */
		work: arr(Work),
		/** Which questions the person can't act on yet. */
		later: arr(Later),
		/** The places the one who reads this gave its work in the one queue over all workspaces. */
		ranks: map(num()),
		/** What the person put off; some may be over. */
		snoozes: arr(Snooze),
		/** What the person answered last about each piece of work. */
		said: arr(Said),
		/** The work the person added that the coordinator was told of. */
		told: arr(WorkId),
		/** What a piece of work shows once its row is opened, by its id. */
		shows: map(Shown),
		/** The one workspace a piece of work is made for, by its id. What is for all isn't in it. */
		madeFor: map(WorkspaceId),
		/** How much each open question asks of the person, by its id, where its agent said so; some may be over. */
		sizes: map(Size),
		/** What the chats beside it were last seen doing, and when. */
		doings: map(Step),
	},
	methods: {
		/** Changes or adds a piece of work. */
		change: method(WorkChange),
		/** Takes a piece of work off the list. */
		remove: method(obj({ id: WorkId })),
		/**
		 * Notes that `session` asked `question`: it is about the one piece of work that chat still does, if it is one. `isTry`: it
		 * is something to try, of which a few are asked at a time.
		 */
		asked: method(obj({ session: SessionId, question: Question, isTry: bool() })),
		/** Puts an open question off until something has happened; again: until another time. */
		putOff: method(Later),
		/** Says that `question` can be acted on now. */
		ready: method(obj({ question: Question })),
		/** Puts off what calls the person. Theirs alone: no agent does. */
		snooze: method(Snooze),
		/** Ends a snooze. Theirs alone. */
		wake: method(obj({ of: SnoozeOf })),
		/** Gives its work places in the caller's own queue, in place of those before. Theirs alone. */
		rank: method(obj({ ranks: map(num()) })),
		/** Notes what the agent that calls it said of its work: a line for the person. It goes once the chat rests. */
		noteLine: method(obj({ line: str({ max: 300 }) })),
		/** Notes that the agent that calls it took a step, and what it is doing. */
		noteDoing: method(obj({ doing: oneOf(...DOINGS) })),
		/** Has the chat that calls it woken while fewer than `threads` others work and there is work nobody is on; 0: no more. */
		wantAtWork: method(obj({ threads: int({ min: 0, max: 20 }) })),
		/** All work with how it stands now. */
		look: method(obj({}), arr(WorkNow)),
	},
	ticks: {
		read: {
			label: messages.message("tickRead"),
			gives: ["work", "later", "ranks", "snoozes", "said", "told", "shows", "madeFor", "sizes", "doings"],
			atLeast: viewer,
		},
		plan: {
			label: messages.message("tickPlan"),
			gives: [
				"read",
				"change",
				"remove",
				"asked",
				"putOff",
				"ready",
				"snooze",
				"wake",
				"rank",
				"noteLine",
				"noteDoing",
				"wantAtWork",
				"look",
			],
			atLeast: participant,
		},
	},
	input: obj({}),
});

/** Every list anywhere below a place. */
export const YourMoveLists = yourMovePlugin.selection("lists", {
	kinds: [YourMoveKind],
	depth: "below",
	sort: [{ by: "madeAt", dir: "asc" }],
});

/** A Your move's id. */
export type YourMoveId = IdOf<typeof YourMoveKind>;
/** See `YourMoveId`. */
export const YourMoveId = str<YourMoveId>();
