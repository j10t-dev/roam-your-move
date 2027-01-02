// What agents get: where Your move is added, how to ask a person, and the work to read and change; anywhere, the tool
// that adds it to a place.

import {
	agentTool,
	arr,
	defineFacet,
	forbidden,
	int,
	obj,
	type RequestId,
	reportError,
	sessionOf,
	str,
	Workspace,
	WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { conversationKey } from "@earendil-works/pi-roam/v1/harness";
import { chord, hook, ToolTask } from "@earendil-works/pi-roam/v1/worker";
import {
	answered,
	defineTool,
	type HeldThing,
	MAKER_NOTE,
	makeAsAgents,
	type SessionObjects,
	thingHarness,
	thingTools,
	WORKSPACE_FROM,
} from "@earendil-works/pi-roam/v1/worker/harness";
import { isTry } from "./board.ts";
import { Question, Until, WorkChange, WorkId, WorkNow, YourMoveId, YourMoveKind } from "./contract.ts";
import { CoordinatorKind } from "./coordinator-contract/contract.ts";
import { momentOf } from "./later.ts";
import { doingNotes } from "./note-doing.ts";
import { HOW_TO_ASK } from "./prompt.ts";

const DESCRIPTION =
	"Your move: the list, beside this workspace's chats, of the work in its order and of what needs the person.";

/** Roam's own tool for asking a person, called directly or from a script. */
const ASK = agentTool(Workspace.name, "ask");

/** Coordinator's own tool for a thread to say where its work stands. */
const NOTE = agentTool(CoordinatorKind.name, "note");

export default defineFacet((_host, self) => {
	thingTools(self, YourMoveKind, { description: DESCRIPTION, tools: ({ here }) => [makeTool(here)] });
	thingHarness(self, YourMoveKind, (added, { here, agent }) => {
		// As on the page: a list in the chat itself (`depth` 0), which an earlier version let in, is beside no chats.
		const nearest = added.findLast(({ depth }) => depth > 0);
		if (nearest === undefined) return {};
		return {
			description: DESCRIPTION,
			tools: [
				lookTool(nearest),
				changeTool(nearest),
				removeTool(nearest),
				laterTool(nearest),
				readyTool(nearest),
				wantAtWorkTool(nearest),
			],
			hooks: [noteQuestion(nearest, here), noteDoing(nearest, agent), noteLine(nearest, agent)],
			prompt: [{ key: "your-move", render: () => HOW_TO_ASK }],
		};
	});
});

/** Tells the list of each question as it is asked, so that its answer finds the work it is about. */
function noteQuestion(list: HeldThing<typeof YourMoveKind>, here: SessionObjects["here"]) {
	return hook(ToolTask, {
		afterTool: async (call, result, _api, context) => {
			if (call.name !== ASK || result.isError) return undefined;
			const question = askedIn(result.output ?? []);
			const plan = withTicks(list.ref, "plan");
			if (question === undefined || plan === undefined) return undefined;
			// A question stands whether or not the list knows what it is about: it then shows under its chat's name.
			await plan
				.asked(
					{
						session: sessionOf(here.info.value.workspace),
						question,
						isTry: isTry(String(call.arguments.question)),
					},
					context,
				)
				.catch((error: unknown) => reportError("your move: a question's work", error, context));
			return undefined;
		},
	});
}

/** Tells the list what the agent is doing: its creature shows it. */
function noteDoing(list: HeldThing<typeof YourMoveKind>, agent: SessionObjects["agent"]) {
	const note = doingNotes<string>({
		isOwn: (conversation) => conversation === agent.main.value,
		send: (doing, context) => withTicks(list.ref, "plan")?.noteDoing({ doing }, context),
	});
	return hook(ToolTask, {
		beforeTool: async (call, { conversationId }) => {
			note(call.name, conversationKey(conversationId));
			return undefined;
		},
	});
}

/** Tells the list what the chat's agent says of its own work, with Coordinator's tool for that. */
function noteLine(list: HeldThing<typeof YourMoveKind>, agent: SessionObjects["agent"]) {
	return hook(ToolTask, {
		afterTool: async (call, result, { conversationId }, context) => {
			const { line } = call.arguments;
			if (call.name !== NOTE || result.isError || typeof line !== "string") return undefined;
			if (conversationKey(conversationId) !== agent.main.value) return undefined;
			await withTicks(list.ref, "plan")
				?.noteLine({ line: line.slice(0, 300) }, context)
				.catch((error: unknown) => reportError("your move: what an agent says of its work", error, context));
			return undefined;
		},
	});
}

/** The request a call of `ASK` answers with. */
function askedIn(output: readonly { readonly type: string; readonly text?: string }[]): RequestId | undefined {
	const receipt = /"request"\s*:\s*"([^"]+)"/.exec(output.map(({ text = "" }) => text).join(""))?.[1];
	// Cast: Roam's own tool answers with the id it gave the question.
	return receipt as RequestId | undefined;
}

function lookTool(list: HeldThing<typeof YourMoveKind>) {
	return defineTool({
		name: agentTool(YourMoveKind.name, "look"),
		description:
			"Answers all work here in its order, done work among it. `now` is how each stands, read from its chats and its " +
			"question: nobody has to keep it. Where it is `asked later`, the list holds the question back: don't say that it " +
			"waits for them. Nor where it is `snoozed`: they put it off themselves, until `snoozedUntil`. `standing` is what was decided about it.",
		parameters: obj({}),
		structuredOutputSchema: arr(WorkNow),
		replay: "safe",
		execute: async (_args, _api, context) => answered(await usable(list).look({}, context)),
	});
}

function changeTool(list: HeldThing<typeof YourMoveKind>) {
	return defineTool({
		name: agentTool(YourMoveKind.name, "change"),
		description:
			"Changes one piece of work, only the fields given; an `id` that is new adds one, and needs a `title`: the name " +
			"the person uses for it. `standing`: open; in-use once it is live and the person is to judge it; done; parked " +
			"when they put it off. `waitsFor` holds it until that is there: the id of other work, where it is that. `chats`: the sessions that do it, all of them. " +
			"`question`: a request id from `ask` that is about this work, where the list doesn't know it; `size`: how much it asks of them, 1 to 3, as its squares in the list say. `before` " +
			"or `after` another's id moves it. `shows`: the id of a widget you made, which stands in the opened row, where the work is a thing they can see or press; `null` takes it away. " +
			'Make it either a short film of pictures, which plays once by itself and rests on its last picture, with a line on what it is and "Play again" under it, ' +
			"or something to press that answers right there. What can be pressed has an edge and a fill, and a picture shows no buttons. With less motion set " +
			"(prefers-reduced-motion) the last picture stands at once. It says how high what is in it is, from 60 to 640, at the start and when that changes: " +
			'parent.postMessage({ channel: "j10t.your-move", kind: "height", height: document.body.offsetHeight }, "*"), never the scrollHeight of the page, which is ' +
			"never less than the frame. `for`: the id of the one workspace it is made for, which its row then says; `null`: for all, as for what helps in several. " +
			"The person's \"It's good\" makes it done by itself. Answers `{}`.",
		parameters: WorkChange,
		structuredOutputSchema: obj({}),
		scope: "main",
		execute: async (change, _api, context) => {
			await usable(list).change(change, context);
			return answered({});
		},
	});
}

function removeTool(list: HeldThing<typeof YourMoveKind>) {
	return defineTool({
		name: agentTool(YourMoveKind.name, "remove"),
		description: "Takes a piece of work off the list for good. Only when the person asked for it. Answers `{}`.",
		parameters: obj({ id: WorkId }),
		structuredOutputSchema: obj({}),
		scope: "main",
		execute: async ({ id }, _api, context) => {
			await usable(list).remove({ id }, context);
			return answered({});
		},
	});
}

function laterTool(list: HeldThing<typeof YourMoveKind>) {
	return defineTool({
		name: agentTool(YourMoveKind.name, "later"),
		description:
			"Says that the person can't act on an open question yet: until `at`, a time with its zone as " +
			"2027-01-01T23:00Z, it stands under Coming up and calls nobody. `until`: what has to be so first, to be read after " +
			'"when", as "Plate F is printed". Called again, it moves the time. At `at` the question is theirs, with or ' +
			"without `ready`. Answers `{}`.",
		parameters: obj({ question: Question, at: str({ max: 40 }), until: Until }),
		structuredOutputSchema: obj({}),
		execute: async ({ question, at, until }, _api, context) => {
			await usable(list).putOff({ question, at: momentOf(at), until }, context);
			return answered({});
		},
	});
}

function readyTool(list: HeldThing<typeof YourMoveKind>) {
	return defineTool({
		name: agentTool(YourMoveKind.name, "ready"),
		description:
			"Says that the person can act now on a question put off with `later`: it calls them at once. Answers `{}`.",
		parameters: obj({ question: Question }),
		structuredOutputSchema: obj({}),
		execute: async ({ question }, _api, context) => {
			await usable(list).ready({ question }, context);
			return answered({});
		},
	});
}

function wantAtWorkTool(list: HeldThing<typeof YourMoveKind>) {
	return defineTool({
		name: agentTool(YourMoveKind.name, "want_at_work"),
		description:
			"For whoever gives out the work: wakes this chat when fewer than `threads` others here have worked for ten minutes " +
			"while open work has nobody on it, and every 15 minutes for as long as that holds; where no open work is left, " +
			"once, until the list or the number at work changes. Never while Claude's five hours are used up. One chat a " +
			"list; 0 ends it. Answers `{}`.",
		parameters: obj({ threads: int({ min: 0, max: 20 }) }),
		structuredOutputSchema: obj({}),
		scope: "main",
		execute: async ({ threads }, _api, context) => {
			await usable(list).wantAtWork({ threads }, context);
			return answered({});
		},
	});
}

function usable(list: HeldThing<typeof YourMoveKind>) {
	const plan = withTicks(list.ref, "plan");
	if (plan === undefined) throw forbidden("your move: this session may read the list, not change it");
	return plan;
}

function makeTool(here: SessionObjects["here"]) {
	return defineTool({
		name: "make",
		description:
			`Adds Your move to a place (${WORKSPACE_FROM}; needs Admin there), for every chat below it: a workspace, never a ` +
			`chat. One per place. Only when the person asked for it. Answers \`{ list }\`. ${MAKER_NOTE}`,
		parameters: obj({ workspace: WorkspaceId }),
		structuredOutputSchema: obj({ list: YourMoveId }),
		scope: "main",
		execute: async ({ workspace }, _api, context) => {
			const made = { name: "Your move", input: {} };
			return answered({
				list: await chord((ctx) => makeAsAgents(here, workspace, YourMoveKind, made, ctx), context),
			});
		},
	});
}
