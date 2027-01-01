// Tells a list what a chat's agent is doing, from the tools it calls. Never in the agent's way: nothing waits for a note,
// and one that fails is only tried again with the next call.

import { type Context, BACKGROUND_CONTEXT as untilSent } from "@earendil-works/pi-roam/v1";
import type { Doing } from "./creature.ts";
import { doingOf } from "./doing.ts";

/** What `doingNotes` goes by. */
export type NoteTo<Caller> = {
	/** Sends the note; `undefined`: the agent may not. It may fail in any way, at once too. */
	readonly send: (doing: Doing, context: Context) => Promise<unknown> | undefined;
	/** Whether the call is the chat's own, not one of its helpers': then it still has helpers at work. */
	readonly isOwn: (caller: Caller) => boolean;
};

/** How often a chat that goes on doing the same says so: then a list can tell a long job from one that hangs. */
export const SAYS_AGAIN_MS = 60_000;

/** Answers what to run before each tool call; it returns at once and never throws. `now`: the time. */
export function doingNotes<Caller>({ send, isOwn }: NoteTo<Caller>, now: () => number = Date.now) {
	let last: { readonly doing: Doing; readonly at: number } | undefined;
	const note = async (doing: Doing): Promise<void> => {
		const sent = { doing, at: now() };
		last = sent;
		try {
			// Not the call's context: a quick tool is over before its note has left.
			await send(doing, untilSent);
		} catch {
			if (last === sent) last = undefined;
		}
	};
	return (tool: string, caller: Caller): void => {
		// A helper's step is one of the chat's job, which still has helpers at work.
		const doing = (isOwn(caller) ? doingOf(tool) : undefined) ?? last?.doing;
		if (doing === undefined) return;
		if (doing !== last?.doing || now() - last.at >= SAYS_AGAIN_MS) void note(doing);
	};
}
