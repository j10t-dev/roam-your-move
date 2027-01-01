// What the chats beside one list were last seen doing, as their agents' tool calls tell it. Kept in the server's memory
// alone: after a restart a chat at work just works until its next call.

import { type FacetHost, map, method, obj, oneOf, type PiRoamPrincipal, SessionId } from "@earendil-works/pi-roam/v1";
import { YourMoveId } from "./contract.ts";
import { DOINGS, type Doing } from "./creature.ts";
import { yourMovePlugin } from "./plugin.ts";

/** See the file's head. */
export const Doings = yourMovePlugin.local("doings", {
	version: 1,
	params: { list: YourMoveId },
	members: {
		doings: map(oneOf(...DOINGS)),
		note: method(obj({ session: SessionId, doing: oneOf(...DOINGS) })),
	},
});

/** Serves `Doings` on `host`. */
export function serveDoings(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(Doings, (_params, self) => {
		const seen = self.writable<Record<string, Doing>>({});
		return {
			doings: self.derive([seen], ([doings]) => doings),
			note: async ({ session, doing }) => {
				if (seen.value[session] !== doing) seen.set({ ...seen.value, [session]: doing });
				return null;
			},
		};
	});
}
