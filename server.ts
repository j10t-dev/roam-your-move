// The plugin on the server: the work of each list, its changes, and the answers about it.

// roam-test: keeps no state (the work is a stored value of its thing, a mark is its person's and its session's, and what a
// chat is doing belongs to that chat)

import { defineFacet, epochNow } from "@earendil-works/pi-roam/v1";
import { ServerRuntime, serveMarks, serveSelections, thingServer } from "@earendil-works/pi-roam/v1/server";
import { Answers, serveAnswers } from "./answers.ts";
import { SettledAsFailed, YourMoveKind, YourMoveLists } from "./contract.ts";
import { Doings, serveDoings } from "./doings.ts";
import { withChange, withoutWork, withQuestion } from "./work-list.ts";
import { lookAt } from "./work-now.ts";
import { WorkValue } from "./work-value.ts";

export default defineFacet((host) => {
	serveMarks(host, [SettledAsFailed]);
	serveSelections(host, [YourMoveLists]);
	serveAnswers(host);
	serveDoings(host);
	thingServer(host, YourMoveKind, {
		values: [WorkValue],
		implement: ({ thing, caller, self }) => {
			const work = WorkValue.at(self, thing);
			const seen = self.get(Doings, { list: thing });
			const runtime = self.registry(ServerRuntime);
			self.get(Answers, { list: thing });
			const by = caller.kind === "person" ? "person" : "agent";
			return {
				work: () => work.value,
				doings: () => seen.doings,
				change: (change, ctx) => work.update((now) => withChange(now, change, { by, at: epochNow() }), ctx),
				remove: ({ id }, ctx) => work.update((now) => withoutWork(now, id), ctx),
				asked: ({ session, question }, ctx) => work.update((now) => [...withQuestion(now, session, question)], ctx),
				noteDoing: async ({ doing }, ctx) => {
					if (caller.kind === "agent") await seen.note({ session: caller.session, doing }, ctx);
					return null;
				},
				look: (_args, ctx) => runtime.value.host.root((root) => lookAt(thing, work.value.value, root), ctx),
			};
		},
	});
});
