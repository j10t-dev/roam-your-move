// Tells a workspace's coordinator what the person did with its list: work they added at once, a new order once they have
// stopped moving for a minute. A workspace without one has nobody to tell. What is still waited for when the server stops is
// forgotten: the order itself is kept, and agents see it when they look.

import {
	arr,
	type Ctx,
	contribute,
	epochNow,
	type FacetHost,
	isChordError,
	method,
	obj,
	type PiRoamPrincipal,
	reportError,
	type SessionId,
	sleep,
	until,
	Workspace,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { ServerRuntime } from "@earendil-works/pi-roam/v1/server";
import { SessionControl } from "@earendil-works/pi-roam/v1/sessions";
import { Work, WorkId, YourMoveId } from "./contract.ts";
import { yourMovePlugin } from "./plugin.ts";
import { withTold } from "./work-list.ts";
import { placeOf } from "./work-now.ts";
import { ToldValue, WorkValue } from "./work-value.ts";

/** badlogic's workspace with a coordinator. */
const COORDINATED_WORKSPACE = "badlogic.coordinator.workspace";

/** How long the person must have moved nothing. */
const STILL_MS = 60_000;

/** How many pieces of work a new order names. */
const NAMED = 5;

/** A list as the plugin itself holds it: who added or moved work may have left the page by the time it is told. */
const OwnList = yourMovePlugin.local("own-list", {
	version: 1,
	params: { list: YourMoveId },
	members: { work: method(obj({}), arr(Work)), noteTold: method(obj({ id: WorkId })) },
});

/** Tells the coordinator of a list's workspace, in its own time. */
export type Tells = {
	/** `work` was added. */
	added(list: YourMoveId, work: Work): void;
	/** The person moved work, which stood as in `before`. */
	moved(list: YourMoveId, before: readonly Work[]): void;
};

/** See the file's head. */
export function serveTells(host: FacetHost<PiRoamPrincipal>): Tells {
	let run: (<T>(act: (root: Ctx<PiRoamPrincipal>) => Promise<T>) => Promise<T>) | undefined;
	let live: Ctx<PiRoamPrincipal> | undefined;
	const movedAt = new Map<YourMoveId, number>();
	contribute(host, yourMovePlugin.id("tells"), (self) => {
		const runtime = self.registry(ServerRuntime);
		self.onLive(async (ctx) => {
			live = ctx;
			run = (act) => runtime.value.host.root(act, ctx);
		});
		return {};
	});
	host.serve(OwnList, ({ list }, self) => {
		const work = WorkValue.at(self, list);
		const told = ToldValue.at(self, list);
		return {
			work: async () => [...work.value.value],
			noteTold: async ({ id }, ctx) => {
				await told.update((now) => withTold(now, id, work.value.value), ctx);
				return null;
			},
		};
	});
	/** Does `act` while the plugin runs, whoever began it. */
	const begin = (act: (ctx: Ctx<PiRoamPrincipal>) => Promise<unknown>): Promise<unknown> | undefined => {
		const ctx = live;
		return (
			ctx &&
			act(ctx).catch((error: unknown) => {
				if (ctx.abortSignal?.aborted !== true) reportError("your move: telling the coordinator", error, ctx);
			})
		);
	};
	const waitThenTell = async (list: YourMoveId, before: readonly Work[], ctx: Ctx<PiRoamPrincipal>) => {
		for (let left = STILL_MS; left > 0; left = movedAt.get(list)! + STILL_MS - Date.now()) await sleep(left, ctx);
		const requestId = `order:${movedAt.get(list)}`;
		await run?.(async (root) => {
			const text = orderText(before, await (await root.get(OwnList, { list })).work({}, root));
			if (text !== undefined) await tell(list, { text, requestId }, root);
		});
	};
	return {
		added: (list, work) => {
			void begin(async () =>
				run?.(async (root) => {
					if (await tell(list, { text: addedText(work), requestId: `added:${work.id}` }, root))
						await (await root.get(OwnList, { list })).noteTold({ id: work.id }, root);
				}),
			);
		},
		moved: (list, before) => {
			const isWaiting = movedAt.has(list);
			movedAt.set(list, epochNow());
			if (!isWaiting) void begin((ctx) => waitThenTell(list, before, ctx))?.finally(() => movedAt.delete(list));
		},
	};
}

/** What the coordinator reads of work the person added. */
export function addedText({ id, title }: Pick<Work, "id" | "title">): string {
	return `The person added "${title}" to Your move (id: ${id}). Nobody is on it yet; they read there that you have it. Take it at once: give it a thread or do it yourself, add that chat to its \`chats\`, and write in its note what it is for. If nobody can begin, say what it waits for.`;
}

/** What the coordinator reads of a new order; `undefined`: it is as it was. */
export function orderText(before: readonly Work[], now: readonly Work[]): string | undefined {
	const order = now.filter(isToDo);
	const isThere = new Set(order.map(({ id }) => id));
	const old = before.filter((work) => isToDo(work) && isThere.has(work.id)).map(({ id }) => id);
	const wasThere = new Set(old);
	const same = order.map(({ id }) => id).filter((id) => wasThere.has(id));
	if (same.every((id, at) => id === old[at])) return undefined;
	const first = order.slice(0, NAMED).map(({ title, id }, at) => `${at + 1}. ${title} (${id})`);
	return `The person changed the order of the work in Your move. What comes first is done first: begin it if nobody is on it. It begins now with:\n${first.join("\n")}`;
}

const isToDo = ({ standing }: Work) => standing.kind === "open" || standing.kind === "waiting";

/** Sends `text` to the coordinator of the place `list` is in, if there is one it can reach. */
async function tell(
	list: YourMoveId,
	{ text, requestId }: { readonly text: string; readonly requestId: string },
	root: Ctx<PiRoamPrincipal>,
): Promise<boolean> {
	const coordinator = await coordinatorOf(await placeOf(list, root), root);
	if (coordinator === undefined) return false;
	try {
		const control = await root.get(SessionControl, { session: coordinator });
		const author = { kind: "plugin", plugin: yourMovePlugin.name, name: "Your move" } as const;
		await control.send({ text, author, requestId: `your-move:${list}:${requestId}`, whenBusy: "followUp" }, root);
		return true;
	} catch (error) {
		// Archived, it can't be told.
		if (isChordError(error, "forbidden")) return false;
		throw error;
	}
}

/** The session that coordinates `place`, as badlogic's Coordinator plugin names it in the workspace's summary. */
async function coordinatorOf(place: WorkspaceId, root: Ctx<PiRoamPrincipal>): Promise<SessionId | undefined> {
	const workspace = await root.get(Workspace, { workspace: place });
	if ((await until(workspace.info, () => true, root)).kind !== COORDINATED_WORKSPACE) return undefined;
	const activity = withTicks(workspace, "present")?.activity;
	const summary: unknown = activity && (await until(activity, () => true, root)).summary;
	if (typeof summary !== "object" || summary === null || !("session" in summary)) return undefined;
	// Cast: badlogic's plugin writes the id of the session it made, "" until it is made.
	return typeof summary.session === "string" && summary.session !== "" ? (summary.session as SessionId) : undefined;
}
