// What is said of a chat, in words: the same in the sidebar and in the list.

import { messages as sessionsMessages } from "@earendil-works/pi-roam/v1/sessions";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import type { Doing } from "./creature.ts";
import { messages } from "./messages.ts";
import type { Line, Stand } from "./stands.ts";

/** Roam's own words for why a run failed, by its reason. */
const FAILURES = {
	model_error: "failedModel",
	no_model: "failedNoModel",
	reset: "failedReset",
	faulted: "failedFault",
	orphaned: "failedOrphaned",
	interrupted: "failedInterrupted",
	restart_limit: "failedRestarts",
	nothing_to_answer: "failedNothing",
	turn_limit: "failedTurns",
} as const;

const DOING_WORDS = {
	writing: "writing",
	reading: "reading",
	running: "running",
	helpers: "helpers",
} as const satisfies Record<Doing, string>;

/** The words for a chat's line and for why it needs the person. */
export type StandWords = {
	readonly line: (line: Line) => string;
	readonly call: (calls: NonNullable<Stand["calls"]>) => string;
};

/** See `StandWords`. */
export function useStandWords(): StandWords {
	const { t } = useMessages(messages);
	const sessions = useMessages(sessionsMessages).t;
	return {
		line: (line) => {
			switch (line.kind) {
				case "question":
					return line.text;
				case "failure": {
					const key = Object.entries(FAILURES).find(([reason]) => reason === line.reason)?.[1];
					return key === undefined ? t("openToSee") : sessions(key);
				}
				case "long":
					return t("longSince", Math.floor((Date.now() - line.since) / HOUR));
				case "doing":
					return line.doing === undefined ? t("working") : t(DOING_WORDS[line.doing]);
				case "crew":
					return [
						line.calls > 0 ? t("needYou", line.calls) : undefined,
						line.working > 0 ? t("atWork", line.working) : undefined,
					]
						.filter((words) => words !== undefined)
						.join(", ");
			}
		},
		call: (calls) => t(CALL_WORDS[calls]),
	};
}

const HOUR = 60 * 60_000;
const CALL_WORDS = { asks: "callAsks", failed: "callFailed", long: "callLong" } as const;
