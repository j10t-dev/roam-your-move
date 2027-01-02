// The list, one over all workspaces: what needs the reader, what is coming up, then the work in its order and how far it
// all is, what is in use, on hold and done. What is pressed opens right under its line, or leads to its chat. A chat
// without work of its own stands under its own name, and leaves only when it is settled or works or asks again; opening it
// changes nothing.

import { Button } from "@earendil-works/elanor-react";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import { ErrorLine, type ThingViewProps, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { SidePartProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { Fragment, type ReactNode, type RefObject, useEffect, useRef, useState } from "react";
import { doneAt, needsYou } from "./board.ts";
import type { YourMoveId, YourMoveKind } from "./contract.ts";
import { type Every, EveryPartFrom, type Part } from "./every-part.tsx";
import styles from "./list.module.css";
import { messages } from "./messages.ts";
import { ComingRow, QuestionRow, TroubleRow, UnderRow, useDoing } from "./part-rows.tsx";
import { QueueRows } from "./queue-rows.tsx";
import { ThreadRow } from "./rows.tsx";
import type { Thread } from "./threads.ts";
import { OpenRow, WorkRow } from "./work-row.tsx";

/** The view beside the chat `session`. */
export function YourMoveList({ session }: SidePartProps<"list">) {
	return <EveryPartFrom from={session}>{(every) => <EveryList every={every} session={session} />}</EveryPartFrom>;
}

/** The list as a page of its own or a tab: where the sidebar, an agent or a link opens it. Whichever is opened, it is all. */
export function YourMovePage({ workspace }: ThingViewProps<typeof YourMoveKind>) {
	return <EveryPartFrom from={workspace}>{(every) => <EveryList every={every} />}</EveryPartFrom>;
}

/** `session`: the chat it stands beside. */
function EveryList({ every, session }: { readonly every: Every; readonly session?: SessionId }) {
	const { t } = useMessages(messages);
	switch (every.kind) {
		case "loading":
			return <output className={styles.empty}>{t("loading")}</output>;
		case "none":
			return <p className={styles.empty}>{t("notHere")}</p>;
		case "ready":
			return <Ready {...every} beside={session && every.parts.find(({ names }) => names.has(session))?.at.list} />;
	}
}

/** That the questions couldn't be read, and the way to read them again. */
function Unread({ error, retry }: { readonly error: string; readonly retry: (() => void) | undefined }) {
	const { t } = useMessages(messages);
	return (
		<div data-your-move-unread="">
			<ErrorLine text={`${t("unknown")}: ${error}`} />
			{retry && (
				<Button density="compact" hierarchy="secondary" onClick={retry}>
					{t("retry")}
				</Button>
			)}
		</div>
	);
}

/** What each part's list has of something, with the part it is from. */
function ofEach<T>(
	parts: readonly Part[],
	of: (part: Part) => readonly T[],
): { readonly part: Part; readonly one: T }[] {
	return parts.flatMap((part) => of(part).map((one) => ({ part, one })));
}

function Ready({
	parts,
	stray,
	unread,
	beside,
}: Extract<Every, { readonly kind: "ready" }> & { readonly beside: YourMoveId | undefined }) {
	const { t } = useMessages(messages);
	const doing = useDoing();
	const whereOf = (part: Part) => (parts.length === 1 ? undefined : part.name);
	const keyOf = (part: Part, id: string) => `${part.at.list} ${id}`;
	const needs = parts.reduce((sum, { board }) => sum + needsYou(board), stray.length);
	const openRow = useState<string>();
	const list = useRef<HTMLDivElement>(null);
	const yours = useRef<HTMLElement>(null);
	const isAway = useIsAway(yours, needs > 0);
	const action = useAction();
	const settling = (threads: readonly { readonly part: Part; readonly one: Thread }[]) =>
		threads.every(({ part }) => part.settle !== undefined)
			? () =>
					void action.run(async (ctx) => {
						for (const { part, one } of threads) await part.settle?.(one, ctx);
					})
			: undefined;

	// What waited longest comes first, whichever workspace it is from, and what is about one piece of work stays together.
	const asked = ofEach(parts, ({ board }) => board.asked)
		.map((row) => {
			const { work } = row.one;
			const same = row.part.board.asked.filter(
				(other) => other === row.one || (work !== undefined && other.work === work),
			);
			return { ...row, since: Math.min(...same.map((other) => other.asked.at)) };
		})
		.sort((a, b) => a.since - b.since);
	const bySince = (a: { one: { thread: Thread } }, b: { one: { thread: Thread } }) =>
		a.one.thread.since - b.one.thread.since;
	const troubled = [
		...ofEach(parts, ({ board }) => board.failed).sort(bySince),
		...ofEach(parts, ({ board }) => board.long).sort(bySince),
	];
	const coming = ofEach(parts, ({ board }) => board.coming).sort((a, b) => a.one.at - b.one.at);
	const others = ofEach(parts, ({ board }) => board.others);
	const inUse = ofEach(parts, ({ board }) => board.inUse);
	const held = ofEach(parts, ({ board }) => board.held);
	const onHold = ofEach(parts, ({ board }) => board.onHold);
	const finished = ofEach(parts, ({ board }) => board.finished).sort((a, b) => b.one.touchedAt - a.one.touchedAt);
	const done = ofEach(parts, ({ board }) => board.done).sort((a, b) => doneAt(b.one) - doneAt(a.one));
	const total = parts.reduce((sum, { board }) => sum + board.total, 0);
	const doneCount = parts.reduce((sum, { board }) => sum + board.doneCount, 0);
	const workRows = (rows: typeof inUse) =>
		rows.map(({ part, one }) => (
			<Fragment key={keyOf(part, one.id)}>
				<WorkRow names={part.names} plan={part.plan} shows={part.shows[one.id]} where={whereOf(part)} work={one} />
				<UnderRow of={one} part={part} />
			</Fragment>
		));
	const settleAll = settling(finished);
	return (
		<OpenRow value={openRow}>
			<div className={styles.list} data-your-move="" ref={list}>
				<div className={styles.summary}>
					<output data-your-move-summary="">{needs === 0 ? t("nothing") : t("needYou", needs)}</output>
					{needs > 0 && isAway ? (
						<Button
							aria-label={t("backToNeeds")}
							data-your-move-back=""
							density="compact"
							hierarchy="tertiary"
							onClick={() => {
								list.current?.scrollTo({ top: 0 });
								yours.current?.querySelector<HTMLElement>("button, a")?.focus({ preventScroll: true });
							}}
						>
							{t("show")}
						</Button>
					) : null}
				</div>
				{unread.map(({ error, retry }) => (
					<Unread error={error} key={error} retry={retry} />
				))}
				{action.error === undefined ? null : <ErrorLine text={action.error} />}
				{needs === 0 ? null : (
					<section data-your-move-part="yours" ref={yours}>
						{asked.map(({ part, one }) => (
							<QuestionRow about={one} key={one.asked.request} part={part} where={whereOf(part)} />
						))}
						{stray.map((one) => (
							<QuestionRow
								about={{ asked: one, work: undefined, later: undefined }}
								key={one.request}
								where={undefined}
								part={undefined}
							/>
						))}
						{troubled.map(({ part, one }) => (
							<TroubleRow key={one.thread.session} part={part} trouble={one} where={whereOf(part)} />
						))}
					</section>
				)}
				{coming.length === 0 ? null : (
					<Section part="coming" title={t("comingUp")}>
						{coming.map(({ part, one }) => (
							<ComingRow
								coming={one}
								key={keyOf(part, one.asked?.asked.request ?? one.thread?.session ?? "")}
								part={part}
								where={whereOf(part)}
							/>
						))}
					</Section>
				)}
				<section data-your-move-part="going">
					{total === 0 ? null : (
						<div className={styles.order}>
							<h3>{t("going")}</h3>
							<span data-your-move-progress="">{t("progress", doneCount, total)}</span>
						</div>
					)}
					<QueueRows beside={beside} parts={parts} whereOf={whereOf} />
				</section>
				{others.length === 0 ? null : (
					<Section part="others" title={t("others")}>
						{others.map(({ part, one: thread }) => {
							const { mark, said, roams, count } = doing(part, thread);
							return (
								<ThreadRow
									key={thread.session}
									line={said || roams}
									mark={mark}
									settle={undefined}
									settling={false}
									since={count === undefined ? thread.since : undefined}
									thread={thread}
									{...(count === undefined ? {} : { words: count })}
								/>
							);
						})}
					</Section>
				)}
				{inUse.length + held.length === 0 ? null : (
					<Section part="in-use" title={t("inUse")}>
						{workRows(inUse)}
						{held.map(({ part, one }) => (
							<QuestionRow
								about={one}
								key={one.asked.request}
								quiet={{ line: t("askedLater") }}
								where={whereOf(part)}
								part={part}
							/>
						))}
					</Section>
				)}
				{onHold.length === 0 ? null : (
					<Section part="on-hold" title={t("onHold")}>
						{workRows(onHold)}
					</Section>
				)}
				{finished.length === 0 ? null : (
					<Fold part="finished" title={t("finished", finished.length)}>
						{finished.map((row) => (
							<ThreadRow
								key={row.one.session}
								line={t("atRest")}
								settle={settling([row])}
								settling={action.pending}
								since={row.one.touchedAt}
								thread={row.one}
								where={whereOf(row.part)}
							/>
						))}
						{settleAll && (
							<Button density="compact" disabled={action.pending} hierarchy="tertiary" onClick={settleAll}>
								{t("settleAll")}
							</Button>
						)}
					</Fold>
				)}
				{done.length === 0 ? null : (
					<Fold part="done" title={t("done")}>
						{workRows(done)}
					</Fold>
				)}
			</div>
		</OpenRow>
	);
}

/** Whether all of `part` is scrolled out of sight. `isThere`: whether it is drawn. */
function useIsAway(part: RefObject<HTMLElement | null>, isThere: boolean): boolean {
	const [isAway, setIsAway] = useState(false);
	useEffect(() => {
		if (!isThere || part.current === null) return setIsAway(false);
		const seen = new IntersectionObserver((entries) => setIsAway(!entries.at(-1)!.isIntersecting), {
			// The line that stays at the top covers that much.
			rootMargin: "-40px 0px 0px 0px",
			root: part.current.parentElement,
		});
		seen.observe(part.current);
		return () => seen.disconnect();
	}, [part, isThere]);
	return isAway;
}

/** A part that stays closed until it is asked for. */
function Fold({
	part,
	title,
	children,
}: {
	readonly part: string;
	readonly title: string;
	readonly children: ReactNode;
}) {
	const { t } = useMessages(messages);
	const [shows, setShows] = useState(false);
	return (
		<Section
			end={
				<Button
					aria-expanded={shows}
					aria-label={`${t(shows ? "hide" : "show")}: ${title}`}
					data-your-move-fold={part}
					density="compact"
					hierarchy="tertiary"
					onClick={() => setShows(!shows)}
				>
					{t(shows ? "hide" : "show")}
				</Button>
			}
			part={part}
			title={title}
		>
			{shows ? children : null}
		</Section>
	);
}

function Section({
	title,
	part,
	end,
	children,
}: {
	readonly title: string;
	readonly part: string;
	readonly end?: ReactNode;
	readonly children: ReactNode;
}) {
	return (
		<section data-your-move-part={part}>
			<div className={styles.head}>
				<h3>{title}</h3>
				{end}
			</div>
			{children}
		</section>
	);
}
