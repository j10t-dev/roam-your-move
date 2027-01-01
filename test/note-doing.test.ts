import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { setImmediate as soon } from "node:timers/promises";
import type { Doing } from "../creature.ts";
import { doingNotes } from "../note-doing.ts";

type Caller = "the chat" | "a helper";

/** Notes each call in turn, and answers what was sent. `fails`: the sends that fail, the first being 0. */
async function sentFor(calls: readonly (readonly [tool: string, caller?: Caller])[], fails: readonly number[] = []) {
	const sent: Doing[] = [];
	const note = doingNotes<Caller>({
		isOwn: (caller) => caller === "the chat",
		// Not async: a list that is gone throws at once.
		send: (doing) => {
			sent.push(doing);
			if (fails.includes(sent.length - 1)) throw new Error("the list is gone");
			return Promise.resolve();
		},
	});
	for (const [tool, caller = "the chat"] of calls) {
		note(tool, caller);
		await soon();
	}
	return sent;
}

describe("what an agent is doing", () => {
	it("GIVEN calls of the same kind WHEN noted THEN only a change is sent", async () => {
		assert.deepEqual(await sentFor([["read"], ["read"], ["codemode"], ["bash"], ["read"]]), [
			"reading",
			"running",
			"reading",
		]);
	});

	it("GIVEN a list that is gone WHEN an agent calls a tool THEN the call isn't stopped, and the next one tries again", async () => {
		assert.deepEqual(await sentFor([["bash"], ["bash"], ["bash"]], [0]), ["running", "running"]);
	});

	it("GIVEN helpers at work WHEN they read and run THEN the chat still has helpers at work", async () => {
		const calls = [["pi__subagents__tools__spawn"], ["read", "a helper"], ["bash", "a helper"]] as const;

		assert.deepEqual(await sentFor(calls), ["helpers"]);
	});
});
