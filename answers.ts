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
import { afterAnswer, choiceOf, withSaid } from "./work-list.ts";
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
				const about = work.value.value.find(({ questions }) => questions.includes(question));
				if (about !== undefined && answer !== undefined)
					await said.update(
						(now) => withSaid(now, { work: about.id, words: choiceOf(answer), at: epochNow() }),
						ctx,
					);
				await work.update((now) => [...afterAnswer(now, { question, answer }, epochNow())], ctx);
				await later.update((now) => withoutLater(now, question), ctx);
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

/** The words of a question's answer; `undefined` for a result of another form. */
function textOf(result: unknown): string | undefined {
	return typeof result === "object" && result !== null && "text" in result && typeof result.text === "string"
		? result.text
		: undefined;
}
