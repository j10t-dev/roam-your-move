// Takes what an agent said of its work away once its job is over: when its chat, the helpers in it too, has come to rest,
// however that came. It runs while anything holds the list; a line that is left over goes as soon as something does.

import {
	type Ctx,
	type FacetHost,
	type PiRoamPrincipal,
	type Reference,
	reportError,
	type SessionId,
	sleep,
	until,
	untilAborted,
	Workspace,
	withAbortSignal,
} from "@earendil-works/pi-roam/v1";
import { YourMoveId } from "./contract.ts";
import { yourMovePlugin } from "./plugin.ts";
import { type Chats, placeOf, statesOf } from "./work-now.ts";
import { SaidLinesValue } from "./work-value.ts";

/** The follower of the chats whose agents said something in one list: holding it keeps it at work. */
export const SaidLines = yourMovePlugin.local("over-lines", {
	version: 1,
	params: { list: YourMoveId },
	members: {},
});

/** How long a chat must rest: a helper's report begins the next run a moment after the helper's own ended. */
const REST_MS = 2_000;
/** How long after a failure a chat is looked at again. */
const RETRY_MS = 30_000;

/** Serves `SaidLines` on `host`. */
export function serveSaidLines(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(SaidLines, ({ list }, self) => {
		const lines = SaidLinesValue.at(self, list);
		const followed = new Set<string>();
		let live: Ctx<PiRoamPrincipal> | undefined;
		const takeAwayAtRest = async (session: SessionId, ctx: Ctx<PiRoamPrincipal>): Promise<void> => {
			const workspace = await ctx.get(Workspace, { workspace: await placeOf(list, ctx) });
			try {
				await restOf(session, workspace.children, ctx);
			} finally {
				workspace.release();
			}
			await lines.update(({ [session]: _over, ...others }) => others, ctx);
		};
		const follow = async (session: SessionId, ctx: Ctx<PiRoamPrincipal>): Promise<void> => {
			const isOver = (): boolean => ctx.abortSignal?.aborted === true;
			while (!isOver()) {
				try {
					await takeAwayAtRest(session, ctx);
					return;
				} catch (error) {
					if (isOver()) return;
					reportError(`your move: what ${session} said`, error, ctx);
					await sleep(RETRY_MS, ctx).catch(() => undefined);
				}
			}
		};
		const followNew = (): void => {
			if (live === undefined) return;
			const ctx = live;
			for (const session of Object.keys(lines.value.value)) {
				if (followed.has(session)) continue;
				followed.add(session);
				// Cast: a line is kept by the session that said it.
				void follow(session as SessionId, ctx).finally(() => {
					followed.delete(session);
					// The chat may have said something new right after its line went.
					if (ctx.abortSignal?.aborted !== true) followNew();
				});
			}
		};
		self.on(lines.value, followNew);
		self.onLive(async (ctx) => {
			live = ctx;
			followNew();
			await untilAborted(ctx);
		});
		return {};
	});
}

/** Waits until `session`, one of `chats`, has been at rest for `REST_MS`. */
async function restOf(
	session: SessionId,
	chats: Reference<typeof Workspace>["children"],
	ctx: Ctx<PiRoamPrincipal>,
): Promise<void> {
	const isWorking = (now: Chats): boolean => statesOf(now).get(session) === "working";
	for (;;) {
		await until(chats, (now) => !isWorking(now), ctx);
		const soon = AbortSignal.timeout(REST_MS);
		try {
			await until(chats, isWorking, withAbortSignal(soon, ctx));
		} catch (error) {
			if (soon.aborted && ctx.abortSignal?.aborted !== true) return;
			throw error;
		}
	}
}
