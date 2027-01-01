// The list: how things stand in one line, then what needs the reader, the work in its order, what is in use, on hold and
// done. What is pressed opens right under its line. A chat without work of its own stands under its own name, and leaves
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
import { type AskedAbout, type Board, needsYou } from "./board.ts";
import type { YourMoveKind } from "./contract.ts";
import styles from "./list.module.css";
import { messages } from "./messages.ts";
import { OpenQuestion } from "./open-question.tsx";
import type { Place } from "./place.ts";
import { Row, ThreadRow } from "./rows.tsx";
import { useStandWords } from "./stand-words.ts";
import { poseIn } from "./stands.ts";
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

function Ready({ board, stands, names, plan, error, retry, settle }: Extract<PartsHold, { readonly kind: "ready" }>) {
	const { t } = useMessages(messages);
	const { asked, held, failed, long, going, others, inUse, onHold, finished, done } = board;
	// What the reader opened or closed. Until then a question is open only if nothing else needs them: open, it is long, and
	// would push the rest out of sight.
	const [picked, setPicked] = useState<RequestId | null>();
	const only = needsYou(board) === 1 ? (asked[0]?.asked.request ?? null) : null;
	const open = picked === undefined ? only : picked;
	const [showsDone, setShowsDone] = useState(false);
	const [showsHeld, setShowsHeld] = useState(false);
	const action = useAction();
	const settling = (threads: readonly Thread[]) =>
		settle &&
		(() =>
			void action.run(async (ctx) => {
				for (const thread of threads) await settle(thread, ctx);
			}));
	const words = useStandWords();
	const row = (thread: Thread, line: string, name?: string) => (
		<ThreadRow
			key={thread.session}
			line={line}
			mine={stands.get(thread.session)?.calls !== undefined}
			name={name}
			pose={poseIn(stands, thread.session)}
			settle={thread.state === "working" ? undefined : settling([thread])}
			settling={action.pending}
			thread={thread}
		/>
	);
	const question = ({ asked: one, work }: AskedAbout) => (
		<Fragment key={one.request}>
			<Row
				at={one.at}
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
				line={one.text}
				mine
				name={work?.title ?? one.asker}
				onOpen={() => setPicked(one.request === open ? null : one.request)}
				open={one.request === open}
				pose="asks"
				session={one.session}
				work={work?.id}
			/>
			{one.request === open ? <OpenQuestion asked={one} /> : null}
		</Fragment>
	);
	return (
		<div className={styles.list} data-your-move="">
			<Summary board={board} />
			{error === undefined ? null : <Unread error={error} retry={retry} />}
			<ErrorLine text={action.error} />
			{needsYou(board) === 0 ? null : (
				<Section part="yours" title={t("needsYou")}>
					{asked.map(question)}
					{failed.map(({ thread, work }) => row(thread, t("failed"), work?.title))}
					{long.map(({ thread, work }) => row(thread, t("long"), work?.title))}
					{held.length === 0 ? null : (
						<div>
							<Button
								aria-expanded={showsHeld}
								density="compact"
								hierarchy="tertiary"
								onClick={() => setShowsHeld(!showsHeld)}
							>
								{t("held", held.length)}
							</Button>
						</div>
					)}
					{showsHeld ? held.map(question) : null}
				</Section>
			)}
			{going.length === 0 ? null : (
				<Section part="going" title={t("going")}>
					{going.map(({ work, thread }, at) => (
						<WorkRow
							above={going[at - 1]?.work.id}
							below={going[at + 1]?.work.id}
							key={work.id}
							names={names}
							plan={plan}
							stands={stands}
							thread={thread}
							work={work}
						/>
					))}
				</Section>
			)}
			{plan === undefined ? null : <AddWork plan={plan} />}
			{others.length === 0 ? null : (
				<Section part="others" title={t("others")}>
					{others.map((thread) => {
						const line = stands.get(thread.session)?.line;
						return row(thread, line === undefined ? t("working") : words.line(line));
					})}
				</Section>
			)}
			{inUse.length === 0 ? null : (
				<Section part="in-use" title={t("inUse")}>
					{inUse.map((work) => (
						<WorkRow key={work.id} names={names} plan={plan} stands={stands} work={work} />
					))}
				</Section>
			)}
			{onHold.length === 0 ? null : (
				<Section part="on-hold" title={t("onHold")}>
					{onHold.map((work) => (
						<WorkRow key={work.id} names={names} plan={plan} stands={stands} work={work} />
					))}
				</Section>
			)}
			{finished.length === 0 ? null : (
				<Section
					end={
						settle && (
							<Button
								density="compact"
								disabled={action.pending}
								hierarchy="tertiary"
								onClick={settling(finished)}
							>
								{t("settleAll")}
							</Button>
						)
					}
					part="finished"
					title={t("finished")}
				>
					{finished.map((thread) => row(thread, t("atRest")))}
				</Section>
			)}
			{done.length === 0 ? null : (
				<Section
					end={
						<Button
							aria-expanded={showsDone}
							data-your-move-done=""
							density="compact"
							hierarchy="tertiary"
							onClick={() => setShowsDone(!showsDone)}
						>
							{t(showsDone ? "hide" : "show")}
						</Button>
					}
					part="done"
					title={t("doneTitle", done.length)}
				>
					{showsDone
						? done.map((work) => <WorkRow key={work.id} names={names} plan={plan} stands={stands} work={work} />)
						: null}
				</Section>
			)}
		</div>
	);
}

/** How things stand, in one line that stays in sight. */
function Summary({ board }: { readonly board: Board }) {
	const { t } = useMessages(messages);
	const { asked, failed, long, going, others, finished } = board;
	const working = going.filter(({ thread }) => thread !== undefined).length + others.length;
	const said = [
		needsYou(board) === 0 ? t("nothing") : undefined,
		asked.length > 0 ? t("questions", asked.length) : undefined,
		failed.length > 0 ? t("failedCount", failed.length) : undefined,
		long.length > 0 ? t("longCount", long.length) : undefined,
		working > 0 ? t("workingCount", working) : undefined,
		finished.length > 0 ? t("finishedCount", finished.length) : undefined,
	];
	return (
		<output className={styles.summary} data-your-move-summary="">
			{said.filter((words) => words !== undefined).join(" · ")}
		</output>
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
