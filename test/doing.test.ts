import assert from "node:assert/strict";
import { it } from "node:test";
import { doingOf } from "../doing.ts";

for (const [tool, doing] of [
	["bash", "running"],
	["read", "reading"],
	["j10t__web__tools__search", "reading"],
	["edit", "writing"],
	["pi__html_widgets__widget__make", "writing"],
	["pi__subagents__tools__spawn", "helpers"],
	["codemode", undefined],
	["pi__things__workspace__ask", undefined],
] as const)
	it(`GIVEN an agent WHEN it calls ${tool} THEN it is ${doing ?? "at what it was"}`, () => {
		assert.equal(doingOf(tool), doing);
	});
