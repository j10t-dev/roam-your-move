// The list: what needs the reader, then the work in its order and how far it all is, what is in use, on hold and done. What is pressed opens right under its line. A chat without work of its own stands under its own name, and leaves
// only when it is settled or works or asks again; opening it changes nothing.

import { Button } from "@earendil-works/elanor-react";
import type { RequestId } from "@earendil-works/pi-roam/v1";
import { ErrorLine, NotAvailable, type ThingViewProps, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { SidePartProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { Fragment, type ReactNode, type RefObject, useEffect, useRef, useState } from "react";
import { AS_ONE_MS, type AskedAbout, type Coming, needOf, needsYou, type Trouble, waitingFor } from "./board.ts";
import type { SnoozeOf, Work, YourMoveKind } from "./contract.ts";
import { BODY_SIZE, bodyUrl } from "./creature.ts";
import styles from "./list.module.css";
import { messages } from "./messages.ts";
import { OpenQuestion } from "./open-question.tsx";
import type { Place } from "./place.ts";
import { progressOf } from "./progress.ts";
import { type Mark, Row, ThreadRow } from "./rows.tsx";
import { type Call, snoozeOfCall } from "./snooze.ts";
import { SnoozeMenu } from "./snooze-menu.tsx";
import { useStandWords } from "./stand-words.ts";
import type { Thread } from "./threads.ts";
import { ToChat } from "./to-chat.tsx";
import { type PartsHold, type PlaceHold, useParts, usePlace, usePlaceOf } from "./use-parts.ts";
import { AddWork, WorkRow } from "./work-row.tsx";

/** The view beside the chat `session`. */
export function YourMoveList({ session }: SidePartProps<"list">) {
	const hold = usePlace(session);
	return hold.kind === "ready" ? <PlaceList place={hold} /> : <NoPlace hold={hold} />;
}

/** The list as a page of its own or a tab: where an agent, a link or a card opens it by its id. */
export function YourMovePage({ workspace, thing }: ThingViewProps<typeof YourMoveKind>) {
	const { t } = useMessages(messages);
	const hold = usePlaceOf(thing, workspace);
	if (hold.kind !== "ready") return <NoPlace hold={hold} />;
	return (
		<>
			{hold.instead ? <p className={styles.empty}>{t("countsInstead")}</p> : null}
			<PlaceList place={hold} />
		</>
	);
}

/** Why there is no place whose threads could be listed. */
function NoPlace({ hold }: { readonly hold: Exclude<PlaceHold, { readonly kind: "ready" }> }) {
	const { t } = useMessages(messages);
	return hold.kind === "off" ? <p className={styles.empty}>{t("notHere")}</p> : <NotShown hold={hold} />;
}

function PlaceList({ place }: { readonly place: Place }) {
	const hold = useParts(place);
	return hold.kind === "ready" ? <Ready {...hold} /> : <NotShown hold={hold} />;
}

/** Why no list shows, so that none never looks like nothing to do. */
function NotShown({ hold }: { readonly hold: Exclude<PartsHold, { readonly kind: "ready" }> }) {
	const { t } = useMessages(messages);
	switch (hold.kind) {
		case "loading":
			return <output className={styles.empty}>{t("loading")}</output>;
		case "unavailable":
			return <NotAvailable />;
		case "failed":
			return <Unread error={hold.error} retry={hold.retry} />;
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

function Ready({
	board,
	stands,
	looks,
	work: all,
	names,
	plan,
	error,
	retry,
	settle,
}: Extract<PartsHold, { readonly kind: "ready" }>) {
	const { t } = useMessages(messages);
	const { asked, coming, held, failed, long, going, others, inUse, onHold, finished, done, total, doneCount, news } =
		board;
	const needs = needsYou(board);
	// Only the reader opens a question, also where it is the only one: more is shown on a press, never by itself.
	const [open, setOpen] = useState<RequestId | null>(null);
	const list = useRef<HTMLDivElement>(null);
	const yours = useRef<HTMLElement>(null);
	const isAway = useIsAway(yours, needs > 0);
	const action = useAction();
	const settling = (threads: readonly Thread[]) =>
		settle &&
		(() =>
			void action.run(async (ctx) => {
				for (const thread of threads) await settle(thread, ctx);
			}));
	const words = useStandWords();
	/** What the chat `thread` is doing: as its agent says since this job began, else as Roam sees it. */
	const doing = ({ session, step, since }: Thread) => {
		const stand = stands.get(session);
		const said = step?.note !== undefined && step.note.at >= since - AS_ONE_MS ? step.note : undefined;
		const { line = "", count } = said === undefined ? {} : progressOf(said.line);
		return {
			mark: { kind: "working", looks, doing: stand?.doing ?? "running" } as const,
			line: line !== "" ? line : stand?.line === undefined ? t("working") : words.line(stand.line),
			count,
			saidAt: said?.at,
		};
	};
	/** What waits for `one`, under its row. */
	const holdsUp = (one: Work | undefined) =>
		one === undefined
			? null
			: waitingFor(one, all).map(({ id, title }) => (
					<div className={styles.under} data-your-move-waits={id} key={id}>
						<span aria-hidden="true">↳</span>
						<img alt="" src={bodyUrl(looks, true)} {...BODY_SIZE} />
						<span>{t("waits", title)}</span>
					</div>
				));
	/** Puts off what `call` is about. */
	const snoozing = (call: Call, name: string) => {
		const of = snoozeOfCall(call);
		if (plan === undefined || of === undefined) return null;
		return <SnoozeMenu name={name} onPick={(until) => void action.run((ctx) => plan.snooze({ of, until }, ctx))} />;
	};
	/** Ends the snooze `of`. */
	const waking = (of: SnoozeOf, name: string) =>
		plan && (
			<Button
				aria-label={t("wakeNamed", name)}
				data-your-move-wake=""
				density="compact"
				disabled={action.pending}
				hierarchy="tertiary"
				onClick={() => void action.run((ctx) => plan.wake({ of }, ctx))}
			>
				{t("wake")}
			</Button>
		);
	/** What doesn't call the reader yet. */
	const quiet = ({ at, work, asked: about, thread, until }: Coming) => {
		const line = typeof until === "string" ? t("comingLine", at, until) : t("snoozedUntil", at);
		// What an agent put off, the reader may put off for longer; what they did themselves, they may end.
		const end = (name: string) =>
			typeof until === "string"
				? snoozing({ work, session: about?.asked.session, ...(about && { request: about.asked.request }) }, name)
				: waking(until, name);
		if (about !== undefined) return question(about, { line, end: end(work?.title ?? about.asked.asker) });
		if (thread === undefined) return null;
		return (
			<ThreadRow
				end={end(work?.title ?? thread.name)}
				key={thread.session}
				line={line}
				name={work?.title}
				settle={undefined}
				settling={false}
				since={undefined}
				thread={thread}
			/>
		);
	};
	/** A chat that failed or may be stuck: a press leads to it. It can't be put away here, where nobody has read why. */
	const trouble = ({ thread, work }: Trouble) => {
		const line = stands.get(thread.session)?.line;
		return (
			<ThreadRow
				key={thread.session}
				line={line === undefined ? t("failed") : words.line(line)}
				mark={line?.kind === "long" ? CALLS : BROKEN}
				name={work?.title}
				end={snoozing({ work, session: thread.session }, work?.title ?? thread.name)}
				settle={undefined}
				settling={false}
				since={thread.since}
				thread={thread}
			/>
		);
	};
	/** Under a question's name: what it wants, which the open question says itself, and what has to be so first. */
	const need = ({ asked: one, later }: AskedAbout) => {
		const isOpen = one.request === open;
		if (later === undefined) return isOpen ? "" : needOf(one.text);
		return isOpen ? t("unconfirmedOpen", later.until) : t("unconfirmed", later.until, needOf(one.text));
	};
	/**
	 * A question's row, which leads to it in its chat: there is what it is about. One that stands in no chat opens under its
	 * row. `quiet`: why it calls nobody yet, and what can be done about that.
	 */
	const question = (about: AskedAbout, quietly?: { readonly line: string; readonly end?: ReactNode }) => {
		const { asked: one, work } = about;
		const row = (way: Pick<Parameters<typeof Row>[0], "href" | "onOpen" | "open">) => (
			<Row
				{...way}
				end={
					quietly === undefined
						? snoozing({ work, session: one.session, request: one.request }, work?.title ?? one.asker)
						: quietly.end
				}
				line={quietly?.line ?? need(about)}
				mark={quietly === undefined ? CALLS : undefined}
				name={work?.title ?? one.asker}
				session={one.session}
				work={work?.id}
			/>
		);
		const isOpen = one.request === open;
		return (
			<Fragment key={one.request}>
				{one.message !== undefined && one.session !== undefined ? (
					<ToChat at={one.message} session={one.session}>
						{(href) => row({ href })}
					</ToChat>
				) : (
					row({ open: isOpen, onOpen: () => setOpen(isOpen ? null : one.request) })
				)}
				{isOpen ? <OpenQuestion asked={one} /> : null}
				{holdsUp(work)}
			</Fragment>
		);
	};
	return (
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
			{error === undefined ? null : <Unread error={error} retry={retry} />}
			{action.error === undefined ? null : <ErrorLine text={action.error} />}
			{needs === 0 ? null : (
				<section data-your-move-part="yours" ref={yours}>
					{asked.map((one) => question(one))}
					{failed.map(trouble)}
					{long.map(trouble)}
				</section>
			)}
			{news.length === 0 ? null : (
				<Section
					end={
						plan && (
							<Button
								data-your-move-seen=""
								density="compact"
								disabled={action.pending}
								hierarchy="tertiary"
								onClick={() => void action.run((ctx) => plan.seen({ upTo: news.at(-1)!.at }, ctx))}
							>
								{t("seen")}
							</Button>
						)
					}
					part="news"
					title={t("since")}
				>
					{news.map(({ work, at }) => (
						<WorkRow finishedAt={at} key={work.id} names={names} plan={plan} work={work} />
					))}
				</Section>
			)}
			{coming.length === 0 ? null : (
				<Section part="coming" title={t("comingUp")}>
					{coming.map(quiet)}
				</Section>
			)}
			{total === 0 ? null : (
				<section data-your-move-part="going">
					<div className={styles.order}>
						<h3>{t("going")}</h3>
						<span data-your-move-progress="">{t("progress", doneCount, total)}</span>
					</div>
					{going.map(({ work, thread, said }, at) => (
						<Fragment key={work.id}>
							<WorkRow
								above={going[at - 1]?.work.id}
								at={thread && { ...doing(thread), thread }}
								below={going[at + 1]?.work.id}
								names={names}
								place={at + 1}
								plan={plan}
								said={said}
								work={work}
							/>
							{holdsUp(work)}
						</Fragment>
					))}
				</section>
			)}
			{plan === undefined ? null : <AddWork plan={plan} />}
			{others.length === 0 ? null : (
				<Section part="others" title={t("others")}>
					{others.map((thread) => {
						const { mark, line, count } = doing(thread);
						return (
							<ThreadRow
								key={thread.session}
								line={line}
								mark={mark}
								settle={undefined}
								settling={false}
								since={count === undefined ? thread.since : undefined}
								thread={thread}
								words={count}
							/>
						);
					})}
				</Section>
			)}
			{inUse.length + held.length === 0 ? null : (
				<Section part="in-use" title={t("inUse")}>
					{inUse.map((work) => (
						<WorkRow key={work.id} names={names} plan={plan} work={work} />
					))}
					{held.map((one) => question(one, { line: t("askedLater") }))}
				</Section>
			)}
			{onHold.length === 0 ? null : (
				<Section part="on-hold" title={t("onHold")}>
					{onHold.map((work) => (
						<WorkRow key={work.id} names={names} plan={plan} work={work} />
					))}
				</Section>
			)}
			{finished.length === 0 ? null : (
				<Fold part="finished" title={t("finished", finished.length)}>
					{finished.map((thread) => (
						<ThreadRow
							key={thread.session}
							line={t("atRest")}
							settle={settling([thread])}
							settling={action.pending}
							since={thread.touchedAt}
							thread={thread}
						/>
					))}
					{settle && (
						<Button density="compact" disabled={action.pending} hierarchy="tertiary" onClick={settling(finished)}>
							{t("settleAll")}
						</Button>
					)}
				</Fold>
			)}
			{done.length === 0 ? null : (
				<Fold part="done" title={t("done")}>
					{done.map((work) => (
						<WorkRow key={work.id} names={names} plan={plan} work={work} />
					))}
				</Fold>
			)}
		</div>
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

const CALLS: Mark = { kind: "calls" };
const BROKEN: Mark = { kind: "broken" };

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
