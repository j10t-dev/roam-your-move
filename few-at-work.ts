// Wakes a chat that asked for it, as a coordinator does, while too few of the chats beside it are at work and the list has
// work nobody is on. A plain condition, looked at once a minute: no model runs until it holds. How many are wanted is
// stored; since when there are too few is in memory, so after a restart it takes ten minutes again.

import {
	arr,
	BACKGROUND_CONTEXT,
	type Ctx,
	contribute,
	type FacetHost,
	type Host,
	int,
	isChordError,
	method,
	obj,
	type PiRoamPrincipal,
	query,
	reportError,
	SessionId,
	type Static,
	sleep,
	withAbortSignal,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { ServerRuntime } from "@earendil-works/pi-roam/v1/server";
import { SessionControl } from "@earendil-works/pi-roam/v1/sessions";
import { claudeIsUsedUp } from "./claude-hours.ts";
import { type WorkNow, YourMoveId, YourMoveKind } from "./contract.ts";
import { yourMovePlugin } from "./plugin.ts";
import { chatStates, placeOf } from "./work-now.ts";

const LOOK_MS = 60_000;
/** How long one list may take: the process of the chat to wake may have to start. */
const LIST_MS = 60_000;
/** How long too few must have worked: between two jobs a chat rests for a moment. */
const FEW_MS = 10 * 60_000;
/** How long after it was woken a chat is woken again, if it still holds. */
const AGAIN_MS = 15 * 60_000;

const wantedColumns = { list: YourMoveId, session: SessionId, atLeast: int() };
const Wanted = obj(wantedColumns);
/** That `session` is to be woken while fewer than `atLeast` chats beside `list` are at work. */
type Wanted = Static<typeof Wanted>;

const WantedTable = yourMovePlugin.table("wanted-at-work", { version: 1, columns: wantedColumns, key: ["list"] });

/** How many chats each list wants at work, for this plugin's server code alone. */
export const WantedAtWork = yourMovePlugin.local("wanted-at-work", {
	version: 1,
	params: {},
	members: {
		all: method(obj({}), arr(Wanted)),
		/** One wish a list; `atLeast` 0 ends it. */
		want: method(obj({ list: YourMoveId, session: SessionId, atLeast: int() })),
	},
});

/** Serves `WantedAtWork` on `host`, and looks once a minute for as long as the plugin runs. */
export function serveFewAtWork(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(WantedAtWork, (_params, self) => {
		const wanted = self.table(WantedTable);
		return {
			all: (_args, ctx) =>
				self.tx(async (tx) => {
					const found: Wanted[] = [];
					for await (const row of tx.rows(wanted, query(WantedTable))) found.push(row);
					return found;
				}, ctx),
			want: ({ list, session, atLeast }, ctx) =>
				self.tx(async (tx) => {
					if (atLeast > 0) tx.put(wanted, { list, session, atLeast });
					else if ((await tx.get(wanted, { list })) !== undefined) tx.delete(wanted, { list });
					return null;
				}, ctx),
		};
	});
	contribute(host, yourMovePlugin.id("few-at-work"), (self) => {
		const runtime = self.registry(ServerRuntime);
		self.onLive(async (ctx) => {
			const look = fewAtWorkLook(runtime.value.host);
			for (;;) {
				await look(Date.now()).catch((error: unknown) => reportError("your move: who is at work", error, ctx));
				await sleep(LOOK_MS, ctx);
			}
		});
		return {};
	});
}

/** Since when too few work, and when the chat was last woken for it (0: never). */
export type Few = { readonly since: number; readonly wokenAt: number };

/** Whether the chat is to be woken at `now`. */
export function isToWake({ since, wokenAt }: Few, now: number): boolean {
	return now - since >= FEW_MS && now - wokenAt >= AGAIN_MS;
}

/** A look through all lists at a given time, which knows what the looks before it saw. */
export function fewAtWorkLook(host: Pick<Host<PiRoamPrincipal>, "root">): (now: number) => Promise<void> {
	const seen = new Map<YourMoveId, Few>();
	return async (now) => {
		const all = await host.root(async (root) => (await root.get(WantedAtWork, {})).all({}, root), BACKGROUND_CONTEXT);
		for (const wanted of all) {
			const context = withAbortSignal(AbortSignal.timeout(LIST_MS), BACKGROUND_CONTEXT);
			await host
				.root((root) => lookAtList(wanted, { seen, now }, root), context)
				.catch((error: unknown) => {
					// An archived list or chat is nobody's to wake; restored, it is looked at again.
					if (!isChordError(error, "forbidden"))
						reportError(`your move: who is at work beside ${wanted.list}`, error, BACKGROUND_CONTEXT);
				});
		}
	};
}

async function lookAtList(
	{ list, session, atLeast }: Wanted,
	{ seen, now }: { readonly seen: Map<YourMoveId, Few>; readonly now: number },
	root: Ctx<PiRoamPrincipal>,
): Promise<void> {
	const place = await placeOf(list, root);
	const states = await chatStates(place, root);
	const atWork = [...states].filter(([chat, state]) => chat !== session && state === "working").length;
	if (atWork >= atLeast) {
		seen.delete(list);
		return;
	}
	const few = seen.get(list) ?? { since: now, wokenAt: 0 };
	seen.set(list, few);
	// At work itself, it may be giving out work right now.
	if (!isToWake(few, now) || states.get(session) === "working") return;
	if (await claudeIsUsedUp(now)) return;
	const held = await root.get(YourMoveKind.contract, { workspace: place, thing: list });
	const work = (await withTicks(held, "plan")?.look({}, root)) ?? [];
	if (!work.some(isFree)) return;
	const control = await root.get(SessionControl, { session });
	const author = { kind: "plugin", plugin: yourMovePlugin.name, name: "Few at work" } as const;
	const text = fewText({ atWork, atLeast, work });
	await control.send({ text, author, requestId: `few-at-work:${list}:${now}`, whenBusy: "followUp" }, root);
	seen.set(list, { ...few, wokenAt: now });
}

/** Whether work can be given to somebody now. */
function isFree({ now, snoozedUntil }: Pick<WorkNow, "now" | "snoozedUntil">): boolean {
	return now === "nobody is on it" && snoozedUntil === undefined;
}

/** The open work that says it is worked on, by a thread that has several such pieces: it can be at one of them only. */
function sharing(work: readonly WorkNow[]): WorkNow[] {
	const going = work.filter(({ now, standing }) => now === "being worked on" && standing.kind === "open");
	return going.filter((one) =>
		going.some((other) => other !== one && other.chats.some((chat) => one.chats.includes(chat))),
	);
}

/** What the chat reads of `work`, all that is on the list. */
export function fewText({
	atWork,
	atLeast,
	work,
}: {
	readonly atWork: number;
	readonly atLeast: number;
	readonly work: readonly WorkNow[];
}): string {
	const shared = sharing(work).map(({ title }) => title);
	return [
		`${atWork} ${atWork === 1 ? "thread is" : "threads are"} at work, and you want at least ${atLeast}. Open in Your move, with nobody on it:`,
		...work.filter(isFree).map(({ id, title }) => `- ${title} (${id})`),
		...(shared.length === 0
			? []
			: [`Sharing a thread with other work, so that one of them lies still: ${shared.join(", ")}.`]),
		"Begin what can be begun, in the list's order. Where one only waits, such as for its release, say so with `waitsFor`: " +
			"then it isn't named again. You hear of this every 15 minutes for as long as it holds.",
	].join("\n");
}
