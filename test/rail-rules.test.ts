import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SessionId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { chatRules, foldedRules, type RailStand } from "../rail-rules.ts";

const PLACE = "01a2d237-0000-733b-8f3e-713dca000001" as WorkspaceId;
const CHAT = "01a2d237-0000-733b-8f3e-713dca000002" as SessionId;

const rules = (stand: Partial<RailStand>) =>
	chatRules({ session: CHAT, pose: "resting", isChief: false, word: undefined, line: undefined, ...stand });

describe("the sidebar's rules", () => {
	it("GIVEN a question with quotes, a backslash, a bracket and a line break WHEN written as a rule THEN it stays one text", () => {
		const found = rules({ line: 'Say "yes"\\ }\n* { display: none }' });

		assert.ok(found.includes(String.raw`content:"Say \"yes\"\\ }* { display: none }"`), found);
	});

	it("GIVEN a very long question WHEN written THEN it is cut, and never in the middle of an escape", () => {
		const found = rules({ line: '"'.repeat(1_000) });

		assert.ok(found.includes(`content:"${'\\"'.repeat(160)}"`));
	});

	it("GIVEN a line WHEN the chat needs the person THEN it is in the colour of a call, and else in a quiet one", () => {
		const colour = (stand: Partial<RailStand>) => /::after\{content:"Why"[^}]*text-(\w+)\)/.exec(rules(stand))?.[1];

		assert.equal(colour({ line: "Why", word: { text: "Failed", tone: "negative" } }), "warning");
		assert.equal(colour({ line: "Why" }), "secondary");
	});

	it("GIVEN less motion is asked for WHEN read THEN the moving picture is only under the rule for those who don't", () => {
		const [still, moving] = rules({ pose: "writing" }).split("@media (prefers-reduced-motion:no-preference)");

		assert.deepEqual([still!.includes("keyframes"), moving!.includes("keyframes")], [false, true]);
	});

	it("GIVEN a place and a chat in it WHEN their rules are written THEN each is about its own row alone", () => {
		const found = [foldedRules(PLACE, "1 needs you"), rules({ line: "Writing" })];

		assert.deepEqual(
			found.map((each) => [each.includes(PLACE), each.includes(CHAT)]),
			[
				[true, false],
				[false, true],
			],
		);
	});
});
