// What is said of a chat, in words.

import { messages as sessionsMessages } from "@earendil-works/pi-roam/v1/sessions";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import type { Doing } from "./creature.ts";
import { messages } from "./messages.ts";
import type { Line } from "./stands.ts";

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

/** The words for a chat's line, and for the sign that it needs the person. */
export type StandWords = {
	readonly line: (line: Line) => string;
	readonly call: (calls: keyof typeof CALL_WORDS) => string;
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
					return key === undefined ? t("failed") : sessions(key);
				}
				case "long":
					return line.step === undefined
						? t("longSince", Math.floor((Date.now() - line.since) / HOUR))
						: t("quietFor", Math.floor((Date.now() - line.step.at) / MINUTE), t(DOING_WORDS[line.step.doing]));
				case "doing":
					return line.doing === undefined ? t("working") : t(DOING_WORDS[line.doing]);
			}
		},
		call: (calls) => t(CALL_WORDS[calls]),
	};
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const CALL_WORDS = { asks: "callAsks", failed: "callFailed", long: "callLong" } as const;
