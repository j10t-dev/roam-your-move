// The plugin on the server: the work of each list, its changes, and the answers about it.

// roam-test: keeps no state (the work is a stored value of its thing, a mark is its person's and its session's, and what a
// chat does and says belongs to that chat)

import {
	type Context,
	type Ctx,
	defineFacet,
	epochNow,
	forbidden,
	invalid,
	type PiRoamPrincipal,
	withAbortSignal,
} from "@earendil-works/pi-roam/v1";
import { ServerRuntime, serveSelections, thingServer } from "@earendil-works/pi-roam/v1/server";
import { Answers, serveAnswers } from "./answers.ts";
import { YourMoveKind, YourMoveLists } from "./contract.ts";
import { Doings, serveDoings, withLines } from "./doings.ts";
import { serveFewAtWork, WantedAtWork } from "./few-at-work.ts";
import { withLater, withoutLater } from "./later.ts";
import { SaidLines, serveSaidLines } from "./said-lines.ts";
import { withoutSnooze, withSnooze } from "./snooze.ts";
import { serveTells } from "./tell.ts";
import { sizesOfAsked, withAbout, withChange, withoutWork, withQuestion } from "./work-list.ts";
import { checkWorkspace, isOpen, lookAt, shownAt } from "./work-now.ts";
import {
	LaterValue,
	MadeForValue,
	RanksValue,
	SaidLinesValue,
	SaidValue,
	ShowsValue,
	SizesValue,
	SnoozesValue,
	ToldValue,
	TriesValue,
	WorkValue,
} from "./work-value.ts";

/** How long a thing or a workspace may take to say where it is. */
const PLACE_MS = 10_000;

export default defineFacet((host) => {
	serveSelections(host, [YourMoveLists]);
	serveAnswers(host);
	serveDoings(host);
	serveSaidLines(host);
	serveFewAtWork(host);
	const tells = serveTells(host);
	thingServer(host, YourMoveKind, {
		values: [
			WorkValue,
			LaterValue,
			TriesValue,
			SaidValue,
			SnoozesValue,
			RanksValue,
			ToldValue,
			ShowsValue,
			MadeForValue,
			SizesValue,
			SaidLinesValue,
		],
		implement: ({ thing, caller, self }) => {
			const work = WorkValue.at(self, thing);
			const later = LaterValue.at(self, thing);
			const tries = TriesValue.at(self, thing);
			const said = SaidValue.at(self, thing);
			const snoozes = SnoozesValue.at(self, thing);
			const shows = ShowsValue.at(self, thing);
			const madeFor = MadeForValue.at(self, thing);
			const sizes = SizesValue.at(self, thing);
			const told = ToldValue.at(self, thing);
			const lines = SaidLinesValue.at(self, thing);
			const ranks = RanksValue.at(self, thing);
			const person = caller.kind === "person" ? caller.person : undefined;
			const seen = self.get(Doings, { list: thing });
			const wanted = self.get(WantedAtWork, {});
			const runtime = self.registry(ServerRuntime);
			self.get(Answers, { list: thing });
			self.get(SaidLines, { list: thing });
			/** Looks something up that may not be there. */
			const withRoot = <T>(look: (root: Ctx<PiRoamPrincipal>) => Promise<T>, ctx: Context) =>
				runtime.value.host.root(look, withAbortSignal(AbortSignal.timeout(PLACE_MS), ctx));
			const by = caller.kind === "person" ? "person" : "agent";
			return {
				work: () => work.value,
				later: () => later.value,
				said: () => said.value,
				snoozes: () => snoozes.value,
				ranks: () => self.derive([ranks.value], ([all]) => (person === undefined ? undefined : all[person]) ?? {}),
				told: () => told.value,
				shows: () => shows.value,
				madeFor: () => madeFor.value,
				sizes: () => sizes.value,
				doings: () => self.derive([seen.doings, lines.value], ([doings, said]) => withLines(doings, said)),
				change: async (change, ctx) => {
					const before = work.value.value;
					const { id, shows: widget, for: workspace, question, size } = change;
					// What can be refused comes first: then nothing of the work has changed.
					const shown = widget == null ? widget : await withRoot((root) => shownAt(widget, root), ctx);
					if (workspace != null) await withRoot((root) => checkWorkspace(workspace, root), ctx);
					await work.update((now) => withChange(now, change, { by, at: epochNow() }), ctx);
					if (shown !== undefined)
						await shows.update((now) => withAbout(now, { id, value: shown }, work.value.value), ctx);
					if (workspace !== undefined)
						await madeFor.update((now) => withAbout(now, { id, value: workspace }, work.value.value), ctx);
					if (question !== undefined && size !== undefined)
						await sizes.update((now) => sizesOfAsked({ ...now, [question]: size }, work.value.value), ctx);
					// An agent that adds or moves work is the one who knows of it.
					if (by === "agent") return null;
					const added = work.value.value.find((work) => work.id === id);
					if (added !== undefined && !before.some((work) => work.id === id)) tells.added(thing, added);
					else if (change.before !== undefined || change.after !== undefined) tells.moved(thing, before);
					return null;
				},
				rank: async ({ ranks: given }, ctx) => {
					if (person === undefined) throw forbidden("your move: the queue over all workspaces is a person's own");
					return ranks.update((now) => ({ ...now, [person]: given }), ctx);
				},
				noteLine: async ({ line }, ctx) => {
					if (caller.kind !== "agent") return null;
					const { session } = caller;
					return lines.update((now) => ({ ...now, [session]: { line, at: epochNow() } }), ctx);
				},
				remove: async ({ id }, ctx) => {
					await work.update((now) => withoutWork(now, id), ctx);
					// Other work may get the same id.
					await shows.update((now) => withAbout(now, { id, value: null }, work.value.value), ctx);
					await madeFor.update((now) => withAbout(now, { id, value: null }, work.value.value), ctx);
					await sizes.update((now) => sizesOfAsked(now, work.value.value), ctx);
					return null;
				},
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
				wantAtWork: async ({ threads }, ctx) => {
					if (caller.kind !== "agent") throw forbidden("your move: it is a chat's agent that is woken");
					return wanted.want({ list: thing, session: caller.session, atLeast: threads }, ctx);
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
									madeFor: madeFor.value.value,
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
