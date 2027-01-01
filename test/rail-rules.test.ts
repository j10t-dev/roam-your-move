import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SessionId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { callRules, creatureRules, foldedRules, mainChatRules } from "../rail-rules.ts";

const PLACE = "01a2d237-0000-733b-8f3e-713dca000001" as WorkspaceId;
const CHAT = "01a2d237-0000-733b-8f3e-713dca000002" as SessionId;

describe("the sidebar's rules", () => {
	it("GIVEN words with quotes, a backslash, a bracket and a line break WHEN written as a rule THEN they stay one text", () => {
		const found = foldedRules(PLACE, 'Say "yes"\\ }\n* { display: none }');

		assert.ok(found.includes(String.raw`content:"" / "Say \"yes\"\\ }* { display: none }"`), found);
	});

	it("GIVEN very long words WHEN written THEN they are cut, and never in the middle of an escape", () => {
		const found = foldedRules(PLACE, '"'.repeat(1_000));

		assert.ok(found.includes(`content:"" / "${'\\"'.repeat(160)}"`));
	});

	it("GIVEN what needs the person and what doesn't WHEN written THEN only the first is yellow, and nothing makes a row higher", () => {
		const calls = [callRules(CHAT, "Needs you"), foldedRules(PLACE, "1 needs you")];

		for (const found of calls) assert.match(found, /color-text-warning/);
		assert.doesNotMatch(creatureRules(PLACE, false), /warning|ffab14/);
		for (const found of [...calls, creatureRules(PLACE, false)]) assert.doesNotMatch(found, /min-block-size|padding/);
	});

	it("GIVEN any way the main chat stands WHEN its rule is written THEN nothing in it is yellow, and less motion is kept", () => {
		for (const pose of ["asks", "failed", "writing", "helpers", "finished", "resting"] as const) {
			const found = mainChatRules(CHAT, PLACE, pose);
			assert.doesNotMatch(found, /warning|ffab14/, pose);
			const [still] = found.split("@media (prefers-reduced-motion:no-preference)");
			assert.equal(still!.includes("keyframes"), false, pose);
		}
	});

	it("GIVEN a place and a chat in it WHEN their rules are written THEN each is about its own row alone", () => {
		const found = [foldedRules(PLACE, "1 needs you"), creatureRules(PLACE, false), callRules(CHAT, "Needs you")];

		assert.deepEqual(
			found.map((each) => [each.includes(PLACE), each.includes(CHAT)]),
			[
				[true, false],
				[true, false],
				[false, true],
			],
		);
	});
});
