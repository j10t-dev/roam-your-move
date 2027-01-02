import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { epochOf, type RequestId, type SessionId } from "@earendil-works/pi-roam/v1";
import type { Snooze, Work } from "../contract.ts";
import { snoozeFor, snoozeTimes, withoutSnooze, withSnooze } from "../snooze.ts";

const NOW = epochOf(1_800_000_000_000);
const LATER = epochOf(NOW + 60_000);
const CHAT = "chat" as SessionId;
const work = (id: string, chats: readonly string[]): Work => ({
	id,
	title: id,
	note: "",
	standing: { kind: "open" },
	chats: chats as SessionId[],
	questions: [],
});
const TABLETS = work("tablets", ["chat"]);
const OTHER = work("other", ["chat"]);
const ofTablets: Snooze = { of: { kind: "work", id: "tablets" }, until: LATER };
const ofChat: Snooze = { of: { kind: "chat", session: CHAT }, until: LATER };

describe("what a snooze keeps quiet", () => {
	for (const { what, snooze, call, at = NOW, quiet } of [
		{
			what: "a question about the snoozed work",
			snooze: ofTablets,
			call: { work: TABLETS, session: CHAT },
			quiet: true,
		},
		{
			what: "a new one of its chat that is about no known work",
			snooze: ofTablets,
			call: { work: undefined, session: CHAT },
			quiet: true,
		},
		{
			what: "one about other work of the same chat",
			snooze: ofTablets,
			call: { work: OTHER, session: CHAT },
			quiet: false,
		},
		{ what: "anything of a snoozed chat", snooze: ofChat, call: { work: OTHER, session: CHAT }, quiet: true },
		{ what: "another chat", snooze: ofChat, call: { work: undefined, session: "else" as SessionId }, quiet: false },
		{
			what: "the snoozed work once its time has come",
			snooze: ofTablets,
			call: { work: TABLETS, session: CHAT },
			at: LATER,
			quiet: false,
		},
	])
		it(`GIVEN ${what} WHEN it calls THEN it is ${quiet ? "quiet" : "heard"}`, () => {
			const found = snoozeFor(
				{ ...call, request: "asked" as RequestId },
				{ snoozes: [snooze], work: [TABLETS, OTHER] },
				at,
			);

			assert.equal(found !== undefined, quiet);
		});
});

describe("the snoozes of a list", () => {
	it("GIVEN a snooze WHEN the same is snoozed again and one is over THEN the new time counts, and the old one goes", () => {
		const over: Snooze = { ...ofChat, until: epochOf(NOW - 1) };
		const again: Snooze = { ...ofTablets, until: epochOf(NOW + 120_000) };

		assert.deepEqual(withSnooze([over, ofTablets], again, NOW), [again]);
		assert.deepEqual(withoutSnooze([again, ofChat], again.of), [ofChat]);
		assert.throws(() => withSnooze([], over, NOW), /past/);
	});
});

describe("the times to choose from", () => {
	const at = (...[day, hour]: [number, number]) => new Date(2027, 0, day, hour, 30).getTime();
	for (const { when, now, names } of [
		{ when: "on a Saturday morning", now: at(2, 9), names: ["hour", "hours", "evening", "tomorrow", "monday"] },
		{ when: "on a Saturday night", now: at(2, 22), names: ["hour", "hours", "tomorrow", "monday"] },
		{ when: "on a Sunday, when tomorrow is Monday", now: at(3, 9), names: ["hour", "hours", "evening", "tomorrow"] },
	])
		it(`GIVEN ${when} WHEN asked THEN they are ${names.join(", ")}, each ahead`, () => {
			const times = snoozeTimes(now);

			assert.deepEqual(
				times.map(({ name }) => name),
				names,
			);
			assert.equal(new Date(times.find(({ name }) => name === "tomorrow")!.at).getHours(), 9);
		});
});
