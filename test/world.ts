// A real Pi Roam with this plugin, Settled, Coordinator and scripted models: a coordinated workspace with two threads and
// Your move, and what the tests do there as its owner.

import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { cp, mkdir, mkdtemp, readdir, rename, rm } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
	type Ctx,
	BACKGROUND_CONTEXT as context,
	epochNow,
	epochOf,
	idOf,
	type KindName,
	MyMarks,
	type PiRoamPrincipal,
	Question,
	type Reference,
	Request,
	type RequestId,
	RequestInbox,
	type SessionId,
	sessionOf,
	ThingsList,
	until,
	uuidv7,
	Workspace,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { makeThing, makeWorkspace, OneThing, raiseAsServer, Things } from "@earendil-works/pi-roam/v1/server";
import {
	AgentConversation,
	AgentKind,
	SessionDefaultsKind,
	SessionWorkspace,
} from "@earendil-works/pi-roam/v1/sessions";
import {
	callAnswer,
	ids,
	type PagePerson,
	type TestServer,
	testModelProvider,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import { type SnoozeOf, type YourMoveId, YourMoveKind } from "../contract.ts";
import { type CoordinatorId, CoordinatorKind, type ThreadNote } from "../coordinator-contract/contract.ts";
import { settle } from "../settled.ts";

/** A test's server and its owner. */
export type World = { readonly server: TestServer; readonly owner: PagePerson };

/** A coordinated workspace, its coordinator's session and its two threads. */
export type Workshop = {
	readonly place: WorkspaceId;
	readonly coordinator: SessionId;
	readonly done: SessionId;
	readonly open: SessionId;
};

/** The plugins beside this one, at the versions that run in j10t's Roam. */
const COORDINATOR = {
	repository: "https://github.com/badlogic/pi-roam-coordinator",
	commit: "88d1c893d393c38d6edfe4a3d3b209a8fb2a1213",
};
const NEWEST = "HEAD";
/** As its repository has it now, whatever we test with. */
export const NEWEST_COORDINATOR = { ...COORDINATOR, commit: NEWEST };
const SETTLED = {
	repository: "https://github.com/j10t-dev/roam-settled",
	commit: "dd81cb2a72685da6a8e8ae05380858dc2937a4fc",
};

/** This plugin, Settled and Coordinator, each in a folder of its own, where a test server takes them. */
export async function pluginFolders(): Promise<string[]> {
	return [await ownFolder(), await fetched(SETTLED), await fetched(COORDINATOR)];
}

/** Where a plugin at a commit stays once it was fetched: every test file needs the same two. */
const FETCHED = join(homedir(), ".cache", "your-move-tests");

/** A plugin as it was at `commit` of its repository, in a folder of its own. */
export async function fetched({ repository, commit }: typeof COORDINATOR): Promise<string> {
	const folder = await mkdtemp(join(tmpdir(), "your-move-test-"));
	if (commit === NEWEST) {
		fetchInto(folder, repository, commit);
		return folder;
	}
	const kept = join(FETCHED, commit);
	if (!existsSync(kept)) {
		await mkdir(FETCHED, { recursive: true });
		const fresh = await mkdtemp(join(FETCHED, "fetching-"));
		fetchInto(fresh, repository, commit);
		// Another test file may have been first.
		await rename(fresh, kept).catch(() => rm(fresh, { recursive: true }));
	}
	await cp(kept, folder, { recursive: true });
	return folder;
}

function fetchInto(folder: string, repository: string, commit: string): void {
	// Run by a push from a worktree, git's own variables name that repository: these calls would change it.
	const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")));
	const git = (...args: string[]) => execFileSync("git", ["-C", folder, ...args], { stdio: "pipe", env });
	git("init", "--quiet");
	git("fetch", "--quiet", "--depth", "1", repository, commit);
	git("checkout", "--quiet", "FETCH_HEAD");
}

/** This plugin in a folder of its own without `node_modules`, where a test server takes it. */
export async function ownFolder(): Promise<string> {
	const root = fileURLToPath(new URL("../", import.meta.url));
	const copy = await mkdtemp(join(tmpdir(), "your-move-test-"));
	for (const name of await readdir(root))
		if (name === "coordinator-contract" || (/\.(ts|tsx|css|json|md)$/.test(name) && name !== "package-lock.json"))
			await cp(join(root, name), join(copy, name), { recursive: true });
	return copy;
}

/**
 * "Workshop" with the threads "Choose a shelf" and "Write the notes"; its coordinator answers `answers` in turn, and "Done
 * thread" `doneAnswers`, or fails each time (`"fails"`), and "Write the notes" `openAnswers`.
 */
export async function workshop(
	world: World,
	answers: readonly string[],
	doneAnswers: readonly string[] | "fails" = [],
	openAnswers: readonly string[] = [],
): Promise<Workshop> {
	await startOn(world, await modelAnswering(world, answers));
	const pi = await piOf(world);
	const place = await asOwner(world, async (ctx) => {
		const at = withTicks(await ctx.get(Workspace, { workspace: pi }), "make")!;
		const made = { kind: "badlogic.coordinator.workspace" as KindName, name: "Workshop", input: {} };
		return (await at.makeWorkspace(made, ctx)).workspace;
	});
	made.set(place, world.server);
	const coordinator = await onlySessionIn(world, place);
	// Without a model each run fails.
	const doneModel = doneAnswers === "fails" ? null : await modelAnswering(world, doneAnswers);
	const done = await newSession(world, place, "Choose a shelf", doneModel);
	const open = await newSession(world, place, "Write the notes", await modelAnswering(world, openAnswers));
	return { place, coordinator, done, open };
}

const made = new Map<WorkspaceId, TestServer>();

/** Takes every workspace away again: one server serves many cases, and the list shows what all of them need. */
export async function removeWorkspaces(world: World): Promise<void> {
	const pi = await piOf(world);
	await asOwner(world, async (ctx) => {
		const at = withTicks(await ctx.get(Workspace, { workspace: pi }), "move")!;
		for (const [workspace, server] of made) {
			if (server !== world.server) continue;
			await at.removeWorkspace({ workspace }, ctx);
			made.delete(workspace);
		}
	});
}

/** A project, which has no main chat. */
export async function plainWorkspace(world: World, name: string): Promise<WorkspaceId> {
	const pi = await piOf(world);
	const place = await asOwner(world, async (ctx) => {
		const at = withTicks(await ctx.get(Workspace, { workspace: pi }), "make")!;
		const input = { folder: tmpdir(), model: null };
		return (await at.makeWorkspace({ kind: "pi.coding.project" as KindName, name, input }, ctx)).workspace;
	});
	made.set(place, world.server);
	return place;
}

/** Adds Your move to `place`, as its owner does from "+ New", and answers its id. */
export function addYourMove(world: World, place: WorkspaceId): Promise<YourMoveId> {
	const by = { kind: "person", person: world.owner.person } as const;
	return world.server.host.root(async (ctx) => {
		const made = { workspace: place, name: "Your move", input: {}, by };
		return (await makeThing(await ctx.get(Things, {}), YourMoveKind, made, ctx)).thing;
	}, context);
}

/** What an agent can't do without: to run scripts, to open things, and its model. */
const NEEDED_FROM_ABOVE = /codemode|places|provider/;

/** Has `place` take nothing else from above, as a workspace made from a recipe does. */
export function hideFromAbove(world: World, place: WorkspaceId): Promise<void> {
	return asOwner(world, async (ctx) => {
		const at = withTicks(await ctx.get(Workspace, { workspace: place }), "hide")!;
		const { list } = await ctx.get(ThingsList, { workspace: place, kind: "" as KindName, from: "above" });
		const { rows } = await until(list, (things) => things.rows.length > 0, within("what comes from above", ctx));
		for (const { kind, thing } of rows)
			if (!NEEDED_FROM_ABOVE.test(kind)) await at.hideThing({ thing, shown: false }, ctx);
	});
}

/** Runs `act` with the work of the list `thing` at `place`, as the owner. */
export function withWork<T>(
	world: World,
	{ place, list }: { readonly place: WorkspaceId; readonly list: YourMoveId },
	act: (plan: WorkPlan, ctx: Ctx<PiRoamPrincipal>) => Promise<T>,
): Promise<T> {
	return asOwner(world, async (ctx) => {
		const held = await ctx.get(YourMoveKind.contract, { workspace: place, thing: list });
		return act(withTicks(held, "plan")!, ctx);
	});
}
/** What changes the work of a list. */
export type WorkPlan = NonNullable<ReturnType<typeof planOf>>;
const planOf = (held: Reference<typeof YourMoveKind.contract>) => withTicks(held, "plan");

/** Has the person put `of` off for so many hours, as "Later" on a question does. */
export function snoozeFor(
	world: World,
	at: { readonly place: WorkspaceId; readonly list: YourMoveId },
	of: SnoozeOf,
	hours: number,
): Promise<unknown> {
	const until = epochOf(epochNow() + hours * 3_600_000);
	return withWork(world, at, (plan, ctx) => plan.snooze({ of, until }, ctx));
}

/** What `session` asks the owner. */
export function questionOf(world: World, session: SessionId): Promise<RequestId> {
	return asOwner(world, async (ctx) => {
		const inbox = await ctx.get(RequestInbox, {});
		const { rows } = await inbox.actionablePage({ limit: 100 }, ctx);
		return rows.find(({ conversation }) => conversation?.session === session)!.request;
	});
}

/** Answers what `session` asks the owner with `text`, with no page. */
export async function answerQuestionOf(world: World, session: SessionId, text: string): Promise<void> {
	const request = await questionOf(world, session);
	await asOwner(world, async (ctx) =>
		withTicks(await ctx.get(Request, { request }), "respond")!.answer({ answer: { text } }, ctx),
	);
}

/** Whether "+ New" offers the owner a Your move at `workspace`. */
export function offersYourMove(world: World, workspace: WorkspaceId): Promise<boolean> {
	return asOwner(world, async (ctx) => {
		const { makes } = await ctx.get(Workspace, { workspace });
		const offered = await until(makes!, (kinds) => kinds.length > 0, within("what can be made", ctx));
		return JSON.stringify(offered).includes(YourMoveKind.name);
	});
}

/** Waits until the coordinator of `place` has `thread` as resolved. */
export function resolvedIn(world: World, place: WorkspaceId, thread: SessionId): Promise<void> {
	return asOwner(world, async (ctx) => {
		const { list } = await ctx.get(ThingsList, { workspace: place, kind: CoordinatorKind.name, from: "here" });
		const { rows } = await until(list, (things) => things.rows.length > 0, within("the coordinator", ctx));
		const held = await ctx.get(CoordinatorKind.contract, {
			workspace: place,
			thing: rows[0]!.thing as CoordinatorId,
		});
		const isResolved = ({ rows: threads }: { readonly rows: readonly ThreadNote[] }) =>
			threads.some(({ session, resolved }) => session === thread && resolved);
		await until(withTicks(held, "read")!.threads!, isResolved, within("the thread resolved", ctx));
	});
}

/** Settles `sessions` for the owner. */
export function settleAll(world: World, sessions: readonly SessionId[]): Promise<void> {
	return asOwner(world, async (ctx) => {
		const marks = await ctx.get(MyMarks, {});
		for (const session of sessions) await settle(marks, { session, upTo: epochNow(), failed: false }, ctx);
	});
}

/** A thread's answer that asks the owner something. */
export function asking(question: string, choices: readonly string[] = ["Yes", "No"]): string {
	const call = `tools.pi__things__workspace__ask(${JSON.stringify({ question, choices })})`;
	return callAnswer("codemode", { code: `return await ${call};` });
}

/** A thread's answer that asks the owner something they can act on in an hour, when "Plate F is printed". */
export function askingForLater(question: string, choices: readonly string[] = ["Yes", "No"]): string {
	const code = [
		`const { request } = await tools.pi__things__workspace__ask(${JSON.stringify({ question, choices })});`,
		"store('asked', request);",
		"const at = new Date(Date.now() + 3600_000).toISOString();",
		"await tools.j10t__your_move__list__later({ question: request, at, until: 'Plate F is printed' });",
		"return (await tools.j10t__your_move__list__look({})).map(({ id, now }) => id + ' is ' + now).join();",
	].join("\n");
	return callAnswer("codemode", { code });
}

/** A thread's answer that asks the owner something about the work `id`, and says how much it asks of them. */
export function askingWithSize(question: string, { id, size }: { readonly id: string; readonly size: number }): string {
	const code = [
		`const { request } = await tools.pi__things__workspace__ask(${JSON.stringify({ question, choices: ["Yes", "No"] })});`,
		`await tools.j10t__your_move__list__change({ id: ${JSON.stringify(id)}, question: request, size: ${size} });`,
		"return 'Asked.';",
	].join("\n");
	return callAnswer("codemode", { code });
}

/** The same thread's answer once the owner can act on it. */
export const SAYS_READY = callAnswer("codemode", {
	code: "await tools.j10t__your_move__list__ready({ question: load('asked') }); return 'Said so.';",
});

/** Sends `text` to `session` as the owner, and waits until its answer contains `answer`. */
export function say(world: World, session: SessionId, text: string, answer: string): Promise<void> {
	return asOwner(world, async (ctx) => {
		const conversation = await mainOf(session, ctx);
		await withTicks(conversation, "send")!.submit({ parts: [text], whenBusy: "followUp", requestId: uuidv7() }, ctx);
		const view = withTicks(conversation, "read")!.view;
		await until(view, (now) => JSON.stringify(now ?? "").includes(answer), within(`"${answer}"`, ctx));
	});
}

/** Makes more threads in `place`, each with what its model answers in turn, or one whose runs fail. */
export async function threadsIn(
	world: World,
	place: WorkspaceId,
	threads: readonly { readonly name: string; readonly answers: readonly string[] | "fails" }[],
): Promise<readonly SessionId[]> {
	const made: SessionId[] = [];
	for (const { name, answers } of threads) {
		const model = answers === "fails" ? null : await modelAnswering(world, answers);
		made.push(await newSession(world, place, name, model));
	}
	return made;
}

/** Sends `text` to `session` as the owner, and doesn't wait for an answer. */
export function startWork(world: World, session: SessionId, text: string): Promise<void> {
	return asOwner(world, async (ctx) => {
		await withTicks(await mainOf(session, ctx), "send")!.submit(
			{ parts: [text], whenBusy: "followUp", requestId: uuidv7() },
			ctx,
		);
	});
}

/** Asks the owner something at `session` from a plugin's own code: no chat has it. */
export function askFromPluginCode(world: World, session: SessionId, question: string): Promise<unknown> {
	return world.server.host.root(
		async (ctx) =>
			raiseAsServer(
				await ctx.get(Things, {}),
				Question,
				{
					workspace: session,
					input: { question, choices: ["Yes", "No"] },
					why: "It ends tonight.",
					by: { kind: "plugin", plugin: ids.plugin("acme.licences") },
					to: [world.owner.person],
				},
				ctx,
			),
		context,
	);
}

/** Runs `act` over a link signed in as the owner. */
export async function asOwner<T>({ server, owner }: World, act: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>): Promise<T> {
	return (await server.client(owner, context)).root(act, context);
}

function piOf({ server }: World): Promise<WorkspaceId> {
	return server.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
}

/** A model at the top of Roam that answers `answers` in turn. */
export async function modelAnswering({ server, owner }: World, answers: readonly string[]): Promise<ModelChoice> {
	const pi = await piOf({ server, owner });
	const provider = await testModelProvider(server, { workspace: pi, by: owner, script: answers }, context);
	return { provider, model: ids.model("faux-1"), thinking: "off" };
}

/** New sessions start on `model`. */
async function startOn(world: World, model: ModelChoice): Promise<void> {
	const pi = await piOf(world);
	const defaults = await until(
		(await world.server.host.get(OneThing, { kind: SessionDefaultsKind.name }, context)).thing,
		(id) => id !== "",
		within("the session defaults", context),
	);
	await asOwner(world, async (ctx) => {
		const thing = ids.thing(defaults, SessionDefaultsKind);
		await withTicks(await ctx.get(SessionDefaultsKind.contract, { workspace: pi, thing }), "edit")!.setFields(
			{ model },
			ctx,
		);
	});
}

export function newSession(
	world: World,
	workspace: WorkspaceId,
	name: string,
	model: ModelChoice | null,
): Promise<SessionId> {
	return world.server.host.root(async (ctx) => {
		const by = { kind: "person", person: world.owner.person } as const;
		const args = { workspace, name, input: { model }, by };
		return sessionOf((await makeWorkspace(await ctx.get(Things, {}), SessionWorkspace, args, ctx)).workspace);
	}, context);
}

/** The session Coordinator makes in a new workspace. */
function onlySessionIn(world: World, place: WorkspaceId): Promise<SessionId> {
	return asOwner(world, async (ctx) => {
		const { children } = await ctx.get(Workspace, { workspace: place });
		const { rows } = await until(children, (list) => list.rows.length > 0, within("the coordinator's session", ctx));
		return sessionOf(rows[0]!.workspace);
	});
}

async function mainOf(session: SessionId, ctx: Ctx<PiRoamPrincipal>) {
	const agent = await agentOf(session, ctx);
	const main = (await until(agent.main, (key) => key !== null, within("the main conversation", ctx)))!;
	return ctx.get(AgentConversation, { session, conversation: main });
}

async function agentOf(session: SessionId, ctx: Ctx<PiRoamPrincipal>) {
	const things = await ctx.get(ThingsList, { workspace: session, kind: AgentKind.name, from: "" });
	const { rows } = await until(things.list, (list) => list.rows.length > 0, within("the session's agent", ctx));
	return ctx.get(AgentKind.contract, { workspace: session, thing: idOf(AgentKind, rows[0]!)! });
}
