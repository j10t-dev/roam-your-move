// The plugin on the server: the work of each list, its changes, and the answers about it.

// roam-test: keeps no state (the work is a stored value of its thing, a mark is its person's and its session's, and what a
// chat is doing belongs to that chat)

import { defineFacet, epochNow, forbidden, invalid, NO_TIME } from "@earendil-works/pi-roam/v1";
import { ServerRuntime, serveMarks, serveSelections, thingServer } from "@earendil-works/pi-roam/v1/server";
import { Answers, serveAnswers } from "./answers.ts";
import { SettledAsFailed, YourMoveKind, YourMoveLists } from "./contract.ts";
import { Doings, serveDoings } from "./doings.ts";
import { withLater, withoutLater } from "./later.ts";
import { withoutSnooze, withSnooze } from "./snooze.ts";
import { withChange, withNews, withoutWork, withQuestion } from "./work-list.ts";
import { isOpen, lookAt } from "./work-now.ts";
import { LaterValue, NewsValue, SaidValue, SeenValue, SnoozesValue, TriesValue, WorkValue } from "./work-value.ts";

export default defineFacet((host) => {
	serveMarks(host, [SettledAsFailed]);
	serveSelections(host, [YourMoveLists]);
	serveAnswers(host);
	serveDoings(host);
	thingServer(host, YourMoveKind, {
		values: [WorkValue, LaterValue, TriesValue, SaidValue, SnoozesValue, NewsValue, SeenValue],
		implement: ({ thing, caller, self }) => {
			const work = WorkValue.at(self, thing);
			const later = LaterValue.at(self, thing);
			const tries = TriesValue.at(self, thing);
			const said = SaidValue.at(self, thing);
			const snoozes = SnoozesValue.at(self, thing);
			const news = NewsValue.at(self, thing);
			const seenUpTo = SeenValue.at(self, thing);
			const person = caller.kind === "person" ? caller.person : undefined;
			const seen = self.get(Doings, { list: thing });
			const runtime = self.registry(ServerRuntime);
			self.get(Answers, { list: thing });
			const by = caller.kind === "person" ? "person" : "agent";
			return {
				work: () => work.value,
				later: () => later.value,
				said: () => said.value,
				snoozes: () => snoozes.value,
				news: () => news.value,
				seenUpTo: () =>
					self.derive([seenUpTo.value], ([all]) => (person === undefined ? undefined : all[person]) ?? NO_TIME),
				doings: () => seen.doings,
				change: async (change, ctx) => {
					const at = epochNow();
					const before = work.value.value;
					await work.update((now) => withChange(now, change, { by, at }), ctx);
					// What the person finished themselves is no news to them.
					if (by === "agent") await news.update((now) => withNews(now, before, work.value.value, at), ctx);
					return null;
				},
				seen: async ({ upTo }, ctx) => {
					if (person !== undefined) await seenUpTo.update((now) => ({ ...now, [person]: upTo }), ctx);
					return null;
				},
				noteLine: async ({ line }, ctx) => {
					if (caller.kind === "agent") await seen.say({ session: caller.session, line }, ctx);
					return null;
				},
				remove: ({ id }, ctx) => work.update((now) => withoutWork(now, id), ctx),
				asked: async ({ session, question, isTry }, ctx) => {
					if (isTry) await tries.update((now) => [...now, question], ctx);
					return work.update((now) => [...withQuestion(now, session, question)], ctx);
				},
				putOff: async (one, ctx) => {
					if (!(await runtime.value.host.root((root) => isOpen(one.question, root), ctx)))
						throw invalid("args", "your move: that question isn't open");
					return later.update((now) => withLater(now, one, epochNow()), ctx);
				},
				ready: ({ question }, ctx) => later.update((now) => withoutLater(now, question), ctx),
				snooze: async (one, ctx) => {
					ofPerson(caller);
					return snoozes.update((now) => withSnooze(now, one, epochNow()), ctx);
				},
				wake: async ({ of }, ctx) => {
					ofPerson(caller);
					return snoozes.update((now) => withoutSnooze(now, of), ctx);
				},
				noteDoing: async ({ doing }, ctx) => {
					if (caller.kind === "agent") await seen.note({ session: caller.session, doing }, ctx);
					return null;
				},
				look: (_args, ctx) =>
					runtime.value.host.root(
						(root) =>
							lookAt(
								thing,
								{
									work: work.value.value,
									later: later.value.value,
									tries: tries.value.value,
									snoozes: snoozes.value.value,
								},
								root,
							),
						ctx,
					),
			};
		},
	});
});

/** Refuses an agent: what the person puts off, none of them may wake or silence. */
function ofPerson({ kind }: { readonly kind: string }): void {
	if (kind !== "person") throw forbidden("your move: only the person snoozes, and only they wake it early");
}
