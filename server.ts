// The plugin on the server: the work of each list, its changes, and the answers about it.

// roam-test: keeps no state (the work is a stored value of its thing, and a mark is its person's and its session's)

import { defineFacet, epochNow, invalid, until } from "@earendil-works/pi-roam/v1";
import { ServerRuntime, serveMarks, thingServer, WorkspaceKindOf } from "@earendil-works/pi-roam/v1/server";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { Answers, serveAnswers } from "./answers.ts";
import { SettledAsFailed, YourMoveKind } from "./contract.ts";
import { withChange, withoutWork, withQuestion } from "./work-list.ts";
import { lookAt } from "./work-now.ts";
import { WorkValue } from "./work-value.ts";

export default defineFacet((host) => {
	serveMarks(host, [SettledAsFailed]);
	serveAnswers(host);
	thingServer(host, YourMoveKind, {
		values: [WorkValue],
		making: async ({ workspace }, ctx) => {
			const kind = await until((await ctx.get(WorkspaceKindOf, { workspace })).kind, (known) => known !== null, ctx);
			if (kind === SessionWorkspace.name)
				throw invalid("args", "your move: a single chat has no chats beside it: add it to its workspace instead");
		},
		implement: ({ thing, caller, self }) => {
			const work = WorkValue.at(self, thing);
			const runtime = self.registry(ServerRuntime);
			self.get(Answers, { list: thing });
			const by = caller.kind === "person" ? "person" : "agent";
			return {
				work: () => work.value,
				change: (change, ctx) => work.update((now) => withChange(now, change, { by, at: epochNow() }), ctx),
				remove: ({ id }, ctx) => work.update((now) => withoutWork(now, id), ctx),
				asked: ({ session, question }, ctx) => work.update((now) => [...withQuestion(now, session, question)], ctx),
				look: (_args, ctx) => runtime.value.host.root((root) => lookAt(thing, work.value.value, root), ctx),
			};
		},
	});
});
