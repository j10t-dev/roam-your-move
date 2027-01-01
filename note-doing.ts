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

/** Answers what to run before each tool call; it returns at once and never throws. */
export function doingNotes<Caller>({ send, isOwn }: NoteTo<Caller>) {
	let last: Doing | undefined;
	const note = async (doing: Doing, caller: Caller): Promise<void> => {
		try {
			if (!isOwn(caller)) return;
			last = doing;
			// Not the call's context: a quick tool is over before its note has left.
			await send(doing, untilSent);
		} catch {
			if (last === doing) last = undefined;
		}
	};
	return (tool: string, caller: Caller): void => {
		const doing = doingOf(tool);
		if (doing !== undefined && doing !== last) void note(doing, caller);
	};
}
