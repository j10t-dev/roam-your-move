import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { YourMoveId } from "../contract.ts";
import { listAt, listFor } from "../place.ts";

const SHOP = "shop" as WorkspaceId;
const CHAT = "chat" as WorkspaceId;
const SHOPS = { list: "the shop's" as YourMoveId, from: SHOP };
const CHATS = { list: "the chat's" as YourMoveId, from: null };
const shown = { place: SHOP, list: SHOPS.list };

describe("which list a chat has", () => {
	for (const { what, lists, found } of [
		{ what: "its workspace's", lists: [SHOPS], found: shown },
		{ what: "its workspace's and one in the chat itself", lists: [SHOPS, CHATS], found: shown },
		{ what: "one in the chat itself alone", lists: [CHATS], found: undefined },
		{ what: "none", lists: [], found: undefined },
	])
		it(`GIVEN ${what} WHEN asked THEN ${found === undefined ? "it has none that counts" : "the workspace's counts"}`, () => {
			assert.deepEqual(listFor(lists), found);
		});
});

describe("what a list opened by its id shows", () => {
	for (const { what, lists, at, found } of [
		{
			what: "the workspace's, from a chat",
			lists: [SHOPS],
			at: { workspace: CHAT, isChat: true },
			found: { ...shown, instead: false },
		},
		{
			what: "the workspace's, from the workspace",
			lists: [{ ...SHOPS, from: null }],
			at: { workspace: SHOP, isChat: false },
			found: { ...shown, instead: false },
		},
	])
		it(`GIVEN ${what} WHEN opened THEN it is shown`, () => {
			assert.deepEqual(listAt(lists, SHOPS.list, at), found);
		});

	it("GIVEN one in a chat itself WHEN opened THEN the workspace's is shown instead, and that is known", () => {
		const at = { workspace: CHAT, isChat: true };

		assert.deepEqual(listAt([SHOPS, CHATS], CHATS.list, at), { ...shown, instead: true });
		assert.equal(listAt([CHATS], CHATS.list, at), undefined);
	});
});
