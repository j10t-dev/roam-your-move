// The list: how things stand in one line, then the reader's move, theirs, and what finished. Every row of the reader's
// move comes before the open question, so a long one never hides the next. A thread leaves only when it is settled, asks
// or works again; opening it changes nothing.

import { Button, ButtonLink } from "@earendil-works/elanor-react";
import type { EpochMs, RequestId, SessionId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
	ChatBubbleIcon,
	ErrorLine,
	NotAvailable,
	RequestSheet,
	type ThingViewProps,
	useAction,
	useLinks,
	useMessages,
	useRequest,
} from "@earendil-works/pi-roam/v1/web";
import { TimeAgo } from "@earendil-works/pi-roam/v1/web/sessions";
import type { SidePartProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { type ReactNode, useState } from "react";
import type { YourMoveKind } from "./contract.ts";
import { Fella, type Pose } from "./fella.tsx";
import styles from "./list.module.css";
import { messages } from "./messages.ts";
import { type Asked, needsYou, type Parts, type Thread } from "./threads.ts";
import { ToChat } from "./to-chat.tsx";
import { type PartsHold, type PlaceHold, useParts, usePlace, usePlaceOf } from "./use-parts.ts";

/** The view beside the chat `session`. */
export function YourMoveList({ session }: SidePartProps<"list">) {
	const hold = usePlace(session);
	return hold.kind === "ready" ? <PlaceList place={hold.place} /> : <NoPlace hold={hold} />;
}

/** The list as a page of its own or a tab: where an agent, a link or a card opens it by its id. */
export function YourMovePage({ workspace, thing }: ThingViewProps<typeof YourMoveKind>) {
	const hold = usePlaceOf(thing, workspace);
	return hold.kind === "ready" ? <PlaceList place={hold.place} /> : <NoPlace hold={hold} />;
}

/** Why there is no place whose threads could be listed. */
function NoPlace({ hold }: { readonly hold: Exclude<PlaceHold, { readonly kind: "ready" }> }) {
	const { t } = useMessages(messages);
	return hold.kind === "off" ? <p className={styles.empty}>{t("notHere")}</p> : <NotShown hold={hold} />;
}

function PlaceList({ place }: { readonly place: WorkspaceId }) {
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

function Ready({ parts, error, retry, settle }: Extract<PartsHold, { readonly kind: "ready" }>) {
	const { t } = useMessages(messages);
	const { asked, failed, long, working, finished } = parts;
	// The one the reader opened, while it is open; else the one that waited longest.
	const [picked, setPicked] = useState<RequestId>();
	const open = asked.find(({ request }) => request === picked) ?? asked[0];
	const action = useAction();
	const settling = (threads: readonly Thread[]) =>
		settle &&
		(() =>
			void action.run(async (ctx) => {
				for (const thread of threads) await settle(thread, ctx);
			}));
	const row = (thread: Thread, pose: Pose, line: string) => (
		<ThreadRow
			key={thread.session}
			line={line}
			pose={pose}
			settle={pose === "working" || pose === "long" ? undefined : settling([thread])}
			settling={action.pending}
			thread={thread}
		/>
	);
	return (
		<div className={styles.list} data-your-move="">
			<Summary parts={parts} />
			{error === undefined ? null : <Unread error={error} retry={retry} />}
			<ErrorLine text={action.error} />
			{needsYou(parts) === 0 ? null : (
				<section data-your-move-part="yours">
					{asked.map(({ request, session, asker, text, at, message }) => (
						<Row
							at={at}
							end={
								session && (
									<ToChat at={message} session={session}>
										{(href) => (
											<ButtonLink
												aria-label={t("openInChatNamed", text)}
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
							key={request}
							line={text}
							mine
							name={asker}
							onOpen={() => setPicked(request)}
							open={request === open?.request}
							pose="asks"
							session={session}
						/>
					))}
					{failed.map((thread) => row(thread, "failed", t("failed")))}
					{long.map((thread) => row(thread, "long", t("long")))}
				</section>
			)}
			{open === undefined ? null : <OpenQuestion asked={open} key={open.request} />}
			{working.length === 0 ? null : (
				<Section part="theirs" title={t("theirMove")}>
					{working.map((thread) => row(thread, "working", thread.line || t("working")))}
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
					{finished.map((thread) => row(thread, "finished", thread.line || t("atRest")))}
				</Section>
			)}
		</div>
	);
}

/** How things stand, in one line that stays in sight. */
function Summary({ parts }: { readonly parts: Parts }) {
	const { t } = useMessages(messages);
	const { asked, failed, long, working, finished } = parts;
	const said = [
		needsYou(parts) === 0 ? t("nothing") : undefined,
		asked.length > 0 ? t("questions", asked.length) : undefined,
		failed.length > 0 ? t("failedCount", failed.length) : undefined,
		long.length > 0 ? t("longCount", long.length) : undefined,
		working.length > 0 ? t("workingCount", working.length) : undefined,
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

/** One line of the list: who, what, since when. Pressing it opens the question, or the thread. */
function Row({
	session,
	name,
	line,
	at,
	pose,
	mine = false,
	open = false,
	onOpen,
	end,
}: {
	readonly session: SessionId | undefined;
	readonly name: string;
	readonly line: string;
	readonly at: EpochMs;
	readonly pose: Pose;
	/** Whether the line is something the reader is to do. */
	readonly mine?: boolean;
	readonly open?: boolean;
	/** Opens a question; without it the row leads to its thread. */
	readonly onOpen?: () => void;
	readonly end?: ReactNode;
}) {
	const links = useLinks();
	const inside = (
		<>
			{session === undefined ? null : <Fella pose={pose} session={session} />}
			<span className={styles.words}>
				<span className={styles.name}>{name}</span>
				<span className={mine ? styles.mine : styles.line}>{line}</span>
			</span>
			<TimeAgo at={at} className={styles.time} />
		</>
	);
	return (
		<div className={styles.row} data-open={open ? "" : undefined} data-your-move-row={session}>
			{onOpen !== undefined ? (
				<button aria-expanded={open} className={styles.press} onClick={onOpen} type="button">
					{inside}
				</button>
			) : session === undefined ? null : (
				<a className={styles.press} href={links.href({ kind: "workspace", workspace: session })}>
					{inside}
				</a>
			)}
			{end}
		</div>
	);
}

function ThreadRow({
	thread: { session, name, touchedAt },
	line,
	pose,
	settle,
	settling,
}: {
	readonly thread: Thread;
	readonly line: string;
	readonly pose: Pose;
	readonly settle: (() => void) | undefined;
	/** Whether one is being settled now: a press would be lost. */
	readonly settling: boolean;
}) {
	const { t } = useMessages(messages);
	return (
		<Row
			at={touchedAt}
			end={
				settle && (
					<Button
						aria-label={t("settleThread", name)}
						density="compact"
						disabled={settling}
						hierarchy="tertiary"
						onClick={settle}
					>
						{t("settle")}
					</Button>
				)
			}
			line={line}
			mine={pose === "failed" || pose === "long"}
			name={name}
			pose={pose}
			session={session}
		/>
	);
}

/** The question whole, in Roam's own form, answered right there; above it who asks, and the way to their chat. */
function OpenQuestion({ asked: { request, session, asker, message } }: { readonly asked: Asked }) {
	const { t } = useMessages(messages);
	const state = useRequest(request);
	return (
		<div className={styles.question} data-your-move-question={request}>
			<RequestSheet
				requester={
					<div className={styles.asker}>
						<span>{t("asks", asker)}</span>
						{session === undefined ? null : (
							<ToChat at={message} session={session}>
								{(href, exact) => (
									<>
										<ButtonLink data-your-move-to-chat="" density="compact" hierarchy="secondary" href={href}>
											{t("openInChat")}
										</ButtonLink>
										{exact ? null : <span>{t("notInChat")}</span>}
									</>
								)}
							</ToChat>
						)}
					</div>
				}
				state={state}
			/>
		</div>
	);
}
