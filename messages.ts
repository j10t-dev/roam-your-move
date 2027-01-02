// The texts people read.

import { formatTime } from "@earendil-works/pi-roam/v1";
import { yourMovePlugin } from "./plugin.ts";
import type { SnoozeTime } from "./snooze.ts";

const CLOCK: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit", hourCycle: "h23" };
const CLOCK_ON_DAY: Intl.DateTimeFormatOptions = { ...CLOCK, weekday: "short", day: "numeric", month: "short" };

/** A longer answer is the person's own words, hardly the name of a choice. */
const CHOICE_MAX = 40;

/** What the buttons of a question without choices say: no choice of a thing. */
const REPLIES: ReadonlySet<string> = new Set([
	"Not needed any more",
	"Done",
	"It didn't work",
	"It's good",
	"Something's not right",
	"Yes",
	"No",
]);

/** The time of day, with its day where that isn't today. */
function clockOf(at: number): string {
	const isDay = (days: number) => {
		const day = new Date();
		day.setDate(day.getDate() + days);
		return new Date(at).toDateString() === day.toDateString();
	};
	if (isDay(1)) return `tomorrow ${formatTime(at, CLOCK)}`;
	return formatTime(at, isDay(0) ? CLOCK : CLOCK_ON_DAY);
}

const SNOOZE_TIMES: Readonly<Record<SnoozeTime["name"], (at: number) => string>> = {
	hour: () => "1 hour",
	hours: () => "3 hours",
	evening: (at) => `Today ${formatTime(at, CLOCK)}`,
	tomorrow: (at) => `Tomorrow ${formatTime(at, CLOCK)}`,
	monday: (at) => `Monday ${formatTime(at, CLOCK)}`,
};

export const messages = yourMovePlugin.messages({
	en: {
		title: "Your move",
		tickRead: "See the list",
		tickPlan: "Change the work on it",
		hiddenLine: "Disabled here: chats here and below show no list.",
		needYou: (count: number) => `${count} ${count === 1 ? "needs" : "need"} you`,
		nothing: "Nothing needs you",
		backToNeeds: "Show what needs you",
		comingUp: "Coming up",
		later: "Later",
		snoozeTime: ({ name, at }: SnoozeTime) => SNOOZE_TIMES[name](at),
		snoozedUntil: (at: number) => `Snoozed until ${clockOf(at)}`,
		wake: "Wake now",
		wakeNamed: (name: string) => `Wake ${name} now`,
		comingLine: (at: number, until: string) => `About ${clockOf(at)}, when ${until}`,
		unconfirmed: (until: string, need: string) => `If ${until}: ${need}`,
		unconfirmedOpen: (until: string) => `If ${until}`,
		going: "Next up",
		progress: (done: number, all: number) => `${done} of ${all} done`,
		said: (answer: string) =>
			REPLIES.has(answer)
				? `You said: ${answer[0]!.toLowerCase()}${answer.slice(1)}`
				: answer.length > CHOICE_MAX
					? `You said: ${answer}`
					: `${answer}, as you chose`,
		clock: (at: number) => clockOf(at),
		waits: (name: string) => `${name} waits for this`,
		madeFor: (workspace: string) => `For ${workspace}`,
		small: "Small",
		medium: "Medium",
		big: "Big",
		askedLater: "You'll be asked later",
		others: "Also at work",
		inUse: "In use. You'll be asked if it's good",
		onHold: "On hold",
		show: "Show",
		hide: "Hide",
		waitsFor: (what: string) => `Waits for: ${what}`,
		done: "Done",
		saidGood: "Done: you said it's good",
		moveUp: "Move up",
		moveDown: "Move down",
		openChat: (name: string) => `Open ${name}`,
		edit: "Edit",
		save: "Save",
		cancel: "Cancel",
		name: "Name",
		note: "Note",
		noteHint: "What you get from it, then more about it",
		putOff: "Move to On hold",
		isOnHold: (title: string) => `${title} is on hold now, further down`,
		takeBack: "Take back",
		takeUp: "Take up again",
		toNextUp: "Move to Next up",
		stands: "Where it stands",
		standsAtWork: (chat: string, line: string, count: string | undefined) =>
			`${chat} is at it now${count === undefined ? "" : `, ${count}`}${line === "" ? "." : `: ${line}`}`,
		aChat: "A chat",
		standsRests: (chat: string) => `${chat} has it. It isn't at work now.`,
		standsTold: "The coordinator has it. Nobody is at work on it yet.",
		standsNobody: "Nobody is on it yet.",
		standsInUse: "In use. You'll be asked if it's good.",
		standsOnHold: "On hold, until you move it to Next up.",
		more: (title: string) => `More for ${title}`,
		itsGood: "It's good",
		remove: "Remove",
		removeSure: "Remove for good?",
		add: "Add work",
		addTo: (workspace: string) => `to ${workspace} ▾`,
		coordinator: "The coordinator",
		hasIt: (who: string) => `${who} has it`,
		addedAs: (place: number, workspace: string | undefined) =>
			workspace === undefined ? `Added as ${place}` : `Added as ${place}, for ${workspace}`,
		showAdded: (place: number) => `Show what you added, number ${place}`,
		movesTo: (place: number) => `Moves to place ${place}`,
		addHint: "Add something, then Enter",
		addHintShort: "Add something",
		finished: (count: number) => `Finished chats, ${count}`,
		failed: "Failed. Open it to see why.",
		quietFor: (minutes: number, last: string) =>
			`May be stuck: no step for ${minutes} minutes. The last: ${last.toLowerCase()}`,
		longSince: (hours: number) => `At one job for over ${hours} ${hours === 1 ? "hour" : "hours"}`,
		working: "Working",
		atRest: "At rest",
		writing: "Writing",
		reading: "Reading",
		running: "Running",
		helpers: "With helpers",
		openWaiting: "Open what needs you",
		openOverview: "Open Coordinator's overview",
		callAsks: "Needs you",
		callFailed: "Failed",
		callLong: "Stuck?",
		openInChat: "Open in chat",
		notInChat: "The question itself isn't in it.",
		settle: "Settle",
		settleThread: (name: string) => `Settle ${name}`,
		settleAll: "Settle all",
		loading: "Loading…",
		unknown: "Can't read your questions",
		inboxRefused: "your Inbox isn't available here",
		retry: "Try again",
		notHere: "This chat's workspace has no Your move. Add it there with + New.",
	},
});
