// The list: what needs the reader, then the work in its order and how far it all is, what is in use, on hold and done. What is pressed opens right under its line. A chat without work of its own stands under its own name, and leaves
// only when it is settled or works or asks again; opening it changes nothing.

import { Button, ButtonLink } from "@earendil-works/elanor-react";
import type { RequestId } from "@earendil-works/pi-roam/v1";
import {
	ChatBubbleIcon,
	ErrorLine,
	NotAvailable,
	type ThingViewProps,
	useAction,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import type { SidePartProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { Fragment, type ReactNode, useState } from "react";
import { type AskedAbout, needOf, needsYou, type Trouble } from "./board.ts";
import type { YourMoveKind } from "./contract.ts";
import styles from "./list.module.css";
import { messages } from "./messages.ts";
import { OpenQuestion } from "./open-question.tsx";
import type { Place } from "./place.ts";
import { type Mark, Row, ThreadRow } from "./rows.tsx";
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
	names,
	plan,
	error,
	retry,
	settle,
}: Extract<PartsHold, { readonly kind: "ready" }>) {
	const { t } = useMessages(messages);
	const { asked, coming, held, failed, long, going, others, inUse, onHold, finished, done, total } = board;
	const needs = needsYou(board);
	// What the reader opened or closed. Until then a question is open only if nothing else needs them: open, it is long, and
	// would push the rest out of sight.
	const [picked, setPicked] = useState<RequestId | null>();
	const only = needs === 1 ? (asked[0]?.asked.request ?? null) : null;
	const open = picked === undefined ? only : picked;
	const action = useAction();
	const settling = (threads: readonly Thread[]) =>
		settle &&
		(() =>
			void action.run(async (ctx) => {
				for (const thread of threads) await settle(thread, ctx);
			}));
	const words = useStandWords();
	/** What the chat `thread` is doing. */
	const doing = ({ session }: Thread) => {
		const stand = stands.get(session);
		return {
			mark: { kind: "working", looks, doing: stand?.doing ?? "running" } as const,
			words: stand?.line === undefined ? t("working") : words.line(stand.line),
		};
	};
	const trouble = ({ thread, work }: Trouble, line: string) => (
		<ThreadRow
			key={thread.session}
			line={line}
			mark={CALLS}
			name={work?.title}
			settle={thread.state === "working" ? undefined : settling([thread])}
			settling={action.pending}
			since={thread.since}
			thread={thread}
		/>
	);
	/** A question's row, and under it the question where it is open. `line`: why it calls nobody yet. */
	const question = ({ asked: one, work, later }: AskedAbout, line?: string) => (
		<Fragment key={one.request}>
			<Row
				end={
					one.session && (
						<ToChat at={one.message} session={one.session}>
							{(href) => (
								<ButtonLink
									aria-label={t("openInChatNamed", one.text)}
									density="compact"
									hierarchy="tertiary"
									href={href}
									title={t("openInChat")}
								>
									<ChatBubbleIcon />
								</ButtonLink>
							)}
						</ToChat>
					)
				}
				line={line ?? (later === undefined ? needOf(one.text) : t("unconfirmed", later.until, needOf(one.text)))}
				mark={line === undefined ? CALLS : undefined}
				name={work?.title ?? one.asker}
				onOpen={() => setPicked(one.request === open ? null : one.request)}
				open={one.request === open}
				session={one.session}
				work={work?.id}
			/>
			{one.request === open ? <OpenQuestion asked={one} /> : null}
		</Fragment>
	);
	return (
		<div className={styles.list} data-your-move="">
			<output className={styles.summary} data-your-move-summary="">
				{needs === 0 ? t("nothing") : t("needYou", needs)}
			</output>
			{error === undefined ? null : <Unread error={error} retry={retry} />}
			{action.error === undefined ? null : <ErrorLine text={action.error} />}
			{needs === 0 ? null : (
				<section data-your-move-part="yours">
					{asked.map((one) => question(one))}
					{failed.map((one) => trouble(one, t("failed")))}
					{long.map((one) => trouble(one, t("long")))}
				</section>
			)}
			{coming.length === 0 ? null : (
				<Section part="coming" title={t("comingUp")}>
					{coming.map((one) => question(one, t("comingLine", one.later.at, one.later.until)))}
				</Section>
			)}
			{total === 0 ? null : (
				<section data-your-move-part="going">
					<div className={styles.order}>
						<h3>{t("going")}</h3>
						<span data-your-move-progress="">{t("progress", done.length, total)}</span>
					</div>
					{going.map(({ work, thread }, at) => (
						<WorkRow
							above={going[at - 1]?.work.id}
							at={thread && { ...doing(thread), thread }}
							below={going[at + 1]?.work.id}
							key={work.id}
							names={names}
							place={at + 1}
							plan={plan}
							work={work}
						/>
					))}
				</section>
			)}
			{plan === undefined ? null : <AddWork plan={plan} />}
			{others.length === 0 ? null : (
				<Section part="others" title={t("others")}>
					{others.map((thread) => {
						const { mark, words: line } = doing(thread);
						return (
							<ThreadRow
								key={thread.session}
								line={line}
								mark={mark}
								settle={undefined}
								settling={false}
								since={thread.since}
								thread={thread}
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
					{held.map((one) => question(one, t("askedLater")))}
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

const CALLS: Mark = { kind: "calls" };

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
