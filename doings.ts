// What the chats beside one list were last seen doing, as their agents' tool calls tell it, and what each agent said of its
// job. A doing is told up to once a minute by every chat at work, so it stays in the server's memory: after a restart a chat
// at work just works until its next call. What was said is told seldom and by nobody again, so it is stored (`SaidLinesValue`).

import {
	type EpochMs,
	epochNow,
	type FacetHost,
	map,
	method,
	obj,
	oneOf,
	type PiRoamPrincipal,
	SessionId,
} from "@earendil-works/pi-roam/v1";
import { type SaidLine, SeenDoing, type Step, YourMoveId } from "./contract.ts";
import { DOINGS } from "./creature.ts";
import { yourMovePlugin } from "./plugin.ts";

/** See the file's head. */
export const Doings = yourMovePlugin.local("doings", {
	version: 2,
	params: { list: YourMoveId },
	members: {
		doings: map(SeenDoing),
		note: method(obj({ session: SessionId, doing: oneOf(...DOINGS) })),
	},
});

/** Serves `Doings` on `host`. */
export function serveDoings(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(Doings, (_params, self) => {
		const seen = self.writable<Readonly<Record<string, SeenDoing>>>({});
		return {
			doings: self.derive([seen], ([doings]) => doings),
			note: async ({ session, doing }) => {
				seen.set({ ...seen.value, [session]: { doing, at: epochNow() } });
				return null;
			},
		};
	});
}

/** The last step of each chat with what its agent said, by session. To say something is a step too. */
export function withLines(
	doings: Readonly<Record<string, SeenDoing>>,
	lines: Readonly<Record<string, SaidLine>>,
): Readonly<Record<string, Step>> {
	const steps = Object.entries(lines).map(([session, note]): readonly [string, Step] => {
		const { doing, at } = doings[session] ?? { doing: "running", at: note.at };
		return [session, { doing, at: Math.max(at, note.at) as EpochMs, note }];
	});
	return { ...doings, ...Object.fromEntries(steps) };
}
