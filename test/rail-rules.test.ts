import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SessionId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { DESIGNS } from "../creature-bodies.ts";
import { kidsOf } from "../kids.ts";
import { callRules, creatureRules, foldedRules, mainChatRules } from "../rail-rules.ts";

const PLACE = "01a2d237-0000-733b-8f3e-713dca000001" as WorkspaceId;
const CHAT = "01a2d237-0000-733b-8f3e-713dca000002" as SessionId;

const ROW = {
	looks: DESIGNS[0]!,
	isAsleep: false,
	kids: kidsOf(DESIGNS[0]!, { asking: [], failed: [], atWork: [CHAT] }),
};

describe("the sidebar's rules", () => {
	it("GIVEN words with quotes, a backslash, a bracket and a line break WHEN written as a rule THEN they stay one text", () => {
		const found = foldedRules(PLACE, { words: 'Say "yes"\\ }\n* { display: none }', isBroken: false });

		assert.ok(found.includes(String.raw`content:"" / "Say \"yes\"\\ }* { display: none }"`), found);
	});

	it("GIVEN very long words WHEN written THEN they are cut, and never in the middle of an escape", () => {
		const found = foldedRules(PLACE, { words: '"'.repeat(1_000), isBroken: false });

		assert.ok(found.includes(`content:"" / "${'\\"'.repeat(160)}"`));
	});

	it("GIVEN what needs the person and what doesn't WHEN written THEN only the first is yellow", () => {
		for (const found of [
			callRules(CHAT, { words: "Needs you", isBroken: false }),
			foldedRules(PLACE, { words: "1 needs you", isBroken: false }),
		])
			assert.match(found, /color-text-warning/);
		for (const found of [creatureRules(PLACE, ROW), mainChatRules(PLACE, CHAT, true)])
			assert.doesNotMatch(found, /warning|ffab14/);
	});

	it("GIVEN a chat that failed WHEN its rule is written THEN its sign is red and not yellow", () => {
		const found = callRules(CHAT, { words: "Failed", isBroken: true });

		assert.match(found, /color-text-negative/);
		assert.doesNotMatch(found, /warning/);
	});

	it("GIVEN less motion is asked for WHEN read THEN the children's moving picture is only under the rule for those who don't", () => {
		const [still, moving] = creatureRules(PLACE, ROW).split("@media (prefers-reduced-motion:no-preference)");

		assert.deepEqual([still!.includes("image/png"), moving!.includes("image/png")], [false, true]);
	});

	it("GIVEN a workspace where nothing works WHEN a thread in it asks THEN the thread's droid moves and the workspace's sleeps on", () => {
		const kids = kidsOf(DESIGNS[0]!, { asking: [CHAT], failed: [], atWork: [] });
		const films = (isAsleep: boolean) =>
			[
				...creatureRules(PLACE, { looks: DESIGNS[0]!, isAsleep, kids }).matchAll(
					/::(before|after)\{[^}]*image\/png/g,
				),
			].map(([, part]) => part);

		assert.deepEqual([films(true), films(false)], [["after"], ["before", "after"]]);
	});

	it("GIVEN rules WHEN read THEN none looks for what has something that has something, which browsers refuse", () => {
		const all = [
			creatureRules(PLACE, ROW),
			mainChatRules(PLACE, CHAT, true),
			mainChatRules(PLACE, CHAT, false),
			callRules(CHAT, { words: "Needs you", isBroken: false }),
			foldedRules(PLACE, { words: "1 needs you", isBroken: false }),
		].join("");

		for (let at = all.indexOf(":has("); at !== -1; at = all.indexOf(":has(", at + 1)) {
			let depth = 1;
			let end = at + 5;
			for (; depth > 0; end++) depth += all[end] === "(" ? 1 : all[end] === ")" ? -1 : 0;
			assert.equal(all.slice(at + 5, end).includes(":has("), false, all.slice(at, end));
		}
	});
});
