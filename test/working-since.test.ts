import assert from "node:assert/strict";
import { it } from "node:test";
import { epochOf, type SessionId } from "@earendil-works/pi-roam/v1";
import { WorkingSince } from "../working-since.ts";

const THREAD = "thread" as SessionId;
const TOUCHED = epochOf(1_000);

it("GIVEN a thread seen at rest WHEN it works THEN its job began when it was first seen at work, until it rests again", () => {
	const since = new WorkingSince();

	assert.equal(since.seen({ session: THREAD, working: false, touchedAt: TOUCHED }, epochOf(5_000)), TOUCHED);
	assert.equal(since.seen({ session: THREAD, working: true, touchedAt: TOUCHED }, epochOf(6_000)), 6_000);
	assert.equal(since.seen({ session: THREAD, working: true, touchedAt: TOUCHED }, epochOf(9_000)), 6_000);
});

it("GIVEN a thread already at work when first seen WHEN asked THEN its job began at its last message", () => {
	const since = new WorkingSince();

	assert.equal(since.seen({ session: THREAD, working: true, touchedAt: TOUCHED }, epochOf(6_000)), TOUCHED);
	assert.equal(since.seen({ session: THREAD, working: true, touchedAt: TOUCHED }, epochOf(9_000)), TOUCHED);
});
