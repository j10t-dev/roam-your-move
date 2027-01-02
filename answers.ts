// Follows the questions asked about the work, and takes each answer in as it comes: "It's good" makes a piece done, with
// no page open and no agent to remember it. It runs while anything holds the list; an answer given meanwhile is there to
// be read once something does, as Roam keeps a question's outcome.

import {
	type Ctx,
	epochNow,
	type FacetHost,
	type PiRoamPrincipal,
	type RequestId,
	reportError,
	sleep,
	until,
	untilAborted,
} from "@earendil-works/pi-roam/v1";
import { RequestOutcomeOf } from "@earendil-works/pi-roam/v1/server";
import { YourMoveId } from "./contract.ts";
import { withoutLater } from "./later.ts";
import { yourMovePlugin } from "./plugin.ts";
import { choiceOf, textOf, withoutAsked, withSaid, withVerdict } from "./work-list.ts";
import { LaterValue, SaidValue, TriesValue, WorkValue } from "./work-value.ts";

/** The follower of one list's questions: holding it keeps it at work. */
export const Answers = yourMovePlugin.local("answers", { version: 1, params: { list: YourMoveId }, members: {} });

/** How long after a failure an answer is asked for again. */
const RETRY_MS = 30_000;

/** Serves `Answers` on `host`. */
export function serveAnswers(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(Answers, ({ list }, self) => {
		const work = WorkValue.at(self, list);
		const later = LaterValue.at(self, list);
		const tries = TriesValue.at(self, list);
		const said = SaidValue.at(self, list);
		const followed = new Set<RequestId>();
		let live: Ctx<PiRoamPrincipal> | undefined;
		const follow = async (question: RequestId, ctx: Ctx<PiRoamPrincipal>): Promise<void> => {
			const asked = await ctx.get(RequestOutcomeOf, { request: question });
			try {
				const outcome = await until(asked.outcome, ({ kind }) => kind !== "open", ctx);
				const answer = outcome.kind === "resolved" ? textOf(outcome.result) : undefined;
				const at = outcome.kind === "resolved" ? outcome.at : epochNow();
				await later.update((now) => withoutLater(now, question), ctx);
				// A change of the work may already be queued: only the write that takes the verdict knows whose it is. The question
				// goes last, so that an interruption before the words are kept has it taken in again.
				let about: string | undefined;
				await work.update((now) => {
					about = now.find(({ questions }) => questions.includes(question))?.id;
					return [...withVerdict(now, { question, answer }, at)];
				}, ctx);
				if (about !== undefined) {
					const id: string = about;
					if (answer !== undefined)
						await said.update((now) => [...withSaid(now, { work: id, words: choiceOf(answer), at })], ctx);
					await work.update((now) => [...withoutAsked(now, { id, question })], ctx);
				}
				await tries.update((now) => now.filter((one) => one !== question), ctx);
			} finally {
				asked.release();
			}
		};
		const followUntilTaken = async (question: RequestId, ctx: Ctx<PiRoamPrincipal>): Promise<void> => {
			const isOver = (): boolean => ctx.abortSignal?.aborted === true;
			while (!isOver()) {
				try {
					await follow(question, ctx);
					return;
				} catch (error) {
					if (isOver()) return;
					reportError(`your move: question ${question}`, error, ctx);
					await sleep(RETRY_MS, ctx).catch(() => undefined);
				}
			}
		};
		const followNew = (): void => {
			if (live === undefined || live.abortSignal?.aborted === true) return;
			const ctx = live;
			const open = [
				...work.value.value.flatMap(({ questions }) => questions),
				...later.value.value.map(({ question }) => question),
				...tries.value.value,
			];
			for (const question of open) {
				if (followed.has(question)) continue;
				followed.add(question);
				void followUntilTaken(question, ctx).finally(() => {
					followed.delete(question);
					// It may have been given to other work while its answer was taken in, which was passed over above.
					followNew();
				});
			}
		};
		self.on(work.value, followNew);
		self.on(later.value, followNew);
		self.on(tries.value, followNew);
		self.onLive(async (ctx) => {
			live = ctx;
			followNew();
			await untilAborted(ctx);
		});
		return {};
	});
}
