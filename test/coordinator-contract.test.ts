// Coordinator's contract is copied here. Under another version the list can't read which chat is the coordinator's own, and
// would list it among the threads. This looks at the newest Coordinator, so that we hear of it before j10t sees it.

import assert from "node:assert/strict";
import { readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { it } from "node:test";
import { fetched, NEWEST_COORDINATOR } from "./world.ts";

const KIND = /thing\("coordinator", \{\s*version: (\d+)/;
const SESSION = /session: union\(\[SessionId, nul\(\)\]\)/;

it("GIVEN the newest Coordinator WHEN compared with our copy of its contract THEN its kind has the same version and names its own chat", async () => {
	const newest = await fetched(NEWEST_COORDINATOR);
	try {
		const ours = await readFile(new URL("../coordinator-contract/contract.ts", import.meta.url), "utf8");
		const theirs = await readFile(join(newest, "contract.ts"), "utf8");
		const again = "copy its contract.ts into coordinator-contract/ again, and raise the commit in test/world.ts";
		assert.equal(KIND.exec(theirs)?.[1], KIND.exec(ours)?.[1], again);
		assert.match(theirs, SESSION, again);
	} finally {
		await rm(newest, { recursive: true, force: true });
	}
});
