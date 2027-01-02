// The list's rows for what needs the reader, what is coming up and what is at work, each of one workspace's list.

import { Button } from "@earendil-works/elanor-react";
import { ErrorLine, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { Fragment, type ReactNode, useState } from "react";
import { AS_ONE_MS, type AskedAbout, type Coming, needOf, type Trouble, waitingFor } from "./board.ts";
import type { Work } from "./contract.ts";
import { BODY_SIZE, bodyUrl } from "./creature.ts";
import type { Part } from "./every-part.tsx";
import styles from "./list.module.css";
import { messages } from "./messages.ts";
import { OpenQuestion } from "./open-question.tsx";
import { isShort, progressOf } from "./progress.ts";
import { type Mark, Row, ThreadRow } from "./rows.tsx";
import { useStandWords } from "./stand-words.ts";
import type { Thread } from "./threads.ts";
import { ToChat } from "./to-chat.tsx";

const CALLS: Mark = { kind: "calls" };
const BROKEN: Mark = { kind: "broken" };

/** The workspace a row is from; `undefined` where all are from one, or it is from none with a list. */
type Where = { readonly where: string | undefined };

/** What waits for `of`, under its row, with the sleeping droid of its workspace. */
export function HoldsUp({ of, part: { work, looks } }: { readonly of: Work | undefined; readonly part: Part }) {
	const { t } = useMessages(messages);
	if (of === undefined) return null;
	return waitingFor(of, work).map(({ id, title }) => (
		<div className={styles.under} data-your-move-waits={id} key={id}>
			<span aria-hidden="true">↳</span>
			<img alt="" src={bodyUrl(looks, true)} {...BODY_SIZE} />
			<span>{t("waits", title)}</span>
		</div>
	));
}

/**
 * A question's row, which leads to it in its chat: there is what it is about. One that stands in no chat opens under its
 * row. `quiet`: why it calls nobody yet, and what can be done about that.
 */
export function QuestionRow({
	about,
	part,
	where,
	quiet,
}: Where & {
	readonly about: AskedAbout;
	/** The list it is from; `undefined`: none. */
	readonly part: Part | undefined;
	readonly quiet?: { readonly line: string; readonly end?: ReactNode };
}) {
	const { t } = useMessages(messages);
	// Only the reader opens one: more is shown on a press, never by itself.
	const [open, setOpen] = useState(false);
	const { asked: one, work, later } = about;
	const need =
		later === undefined
			? open
				? ""
				: needOf(one.text)
			: open
				? t("unconfirmedOpen", later.until)
				: t("unconfirmed", later.until, needOf(one.text));
	const row = (way: Pick<Parameters<typeof Row>[0], "href" | "onOpen" | "open">) => (
		<Row
			{...way}
			end={quiet?.end}
			line={quiet?.line ?? need}
			mark={quiet === undefined ? CALLS : undefined}
			name={work?.title ?? one.asker}
			session={one.session}
			where={where}
			work={work?.id}
		/>
	);
	return (
		<>
			{one.message !== undefined && one.session !== undefined ? (
				<ToChat at={one.message} session={one.session}>
					{(href) => row({ href })}
				</ToChat>
			) : (
				row({ open, onOpen: () => setOpen(!open) })
			)}
			{open ? <OpenQuestion asked={one} /> : null}
			{part === undefined ? null : <HoldsUp of={work} part={part} />}
		</>
	);
}

/** A chat that failed or may be stuck: a press leads to it. It can't be put away here, where nobody has read why. */
export function TroubleRow({ trouble: { thread, work }, part, where }: Where & { trouble: Trouble; part: Part }) {
	const { t } = useMessages(messages);
	const words = useStandWords();
	const line = part.stands.get(thread.session)?.line;
	return (
		<ThreadRow
			line={line === undefined ? t("failed") : words.line(line)}
			mark={line?.kind === "long" ? CALLS : BROKEN}
			name={work?.title}
			settle={undefined}
			settling={false}
			since={thread.since}
			thread={thread}
			where={where}
		/>
	);
}

/** What doesn't call the reader yet. What they put off themselves, they may end. */
export function ComingRow({ coming, part, where }: Where & { readonly coming: Coming; readonly part: Part }) {
	const { t } = useMessages(messages);
	const { plan } = part;
	const action = useAction(plan);
	const { at, work, asked: about, thread, until } = coming;
	const line = typeof until === "string" ? t("comingLine", at, until) : t("snoozedUntil", at);
	const name = work?.title ?? about?.asked.asker ?? thread?.name ?? "";
	const end =
		typeof until === "string" || plan === undefined ? null : (
			<Button
				aria-label={t("wakeNamed", name)}
				data-your-move-wake=""
				density="compact"
				disabled={action.pending}
				hierarchy="tertiary"
				onClick={() => void action.run((ctx) => plan.wake({ of: until }, ctx))}
			>
				{t("wake")}
			</Button>
		);
	return (
		<Fragment>
			{about !== undefined ? (
				<QuestionRow about={about} quiet={{ line, end }} part={part} where={where} />
			) : thread === undefined ? null : (
				<ThreadRow
					end={end}
					line={line}
					name={work?.title}
					settle={undefined}
					settling={false}
					since={undefined}
					thread={thread}
					where={where}
				/>
			)}
			<ErrorLine text={action.error} />
		</Fragment>
	);
}

/** What the chat `thread` is doing. `said`: in its agent's words since this job began, where they are few; `roams`: as Roam sees it. */
export function useDoing() {
	const { t } = useMessages(messages);
	const words = useStandWords();
	return ({ stands, looks }: Part, { session, step, since }: Thread) => {
		const stand = stands.get(session);
		const said = step?.note !== undefined && step.note.at >= since - AS_ONE_MS ? step.note : undefined;
		const { line = "", count } = said === undefined ? {} : progressOf(said.line);
		const roams = stand?.line === undefined ? t("working") : words.line(stand.line);
		return {
			mark: { kind: "working", looks, doing: stand?.doing ?? "running" } as const,
			said: isShort(line) ? line : "",
			all: line,
			roams,
			count,
			saidAt: said?.at,
		};
	};
}
