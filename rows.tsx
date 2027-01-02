// The list's lines. Before the name stands one thing: "!" where it is the reader's turn, a creature where a chat is
// at work, else the number of work that has a place in the order. At the end stands how it is going.

import { Button } from "@earendil-works/elanor-react";
import type { EpochMs, SessionId } from "@earendil-works/pi-roam/v1";
import { useLinks, useMessages } from "@earendil-works/pi-roam/v1/web";
import { TimeAgo } from "@earendil-works/pi-roam/v1/web/sessions";
import type { ReactNode } from "react";
import type { Size } from "./contract.ts";
import type { ChatLooks, Doing } from "./creature.ts";
import { CreaturePicture } from "./creature-picture.tsx";
import { goAlongTo } from "./follow.ts";
import styles from "./list.module.css";
import { messages } from "./messages.ts";
import type { Thread } from "./threads.ts";

/** What stands before a name. `calls`: it is the reader's turn; `broken`: and something went wrong; `doing`: its chat is at work at
 * that, drawn as its workspace's creature. */
export type Mark =
	| { readonly kind: "calls" | "broken" }
	| { readonly kind: "working"; readonly chat: ChatLooks; readonly doing: Doing }
	/** Its place in the order of the work. */
	| { readonly kind: "place"; readonly place: number };

/** How it is going, and since when. */
export type Going = { readonly words?: string | undefined; readonly since?: EpochMs | undefined };

/** One line of the list. Pressing it opens what is under it, or leads to `href` or the thread. */
export function Row({
	session,
	name,
	line,
	mark,
	going,
	work,
	open = false,
	onOpen,
	href,
	size,
	where,
	end,
}: {
	readonly session: SessionId | undefined;
	readonly name: string;
	/** What is said under the name; `""`: nothing. */
	readonly line: string;
	readonly mark?: Mark | undefined;
	readonly going?: Going | undefined;
	/** The piece of work the line is about. */
	readonly work?: string | undefined;
	readonly open?: boolean;
	/** Opens what is under it; without it the row leads to its thread. */
	readonly onOpen?: (() => void) | undefined;
	/** Where in its thread the row leads. */
	readonly href?: string | undefined;
	/** How much it asks of the reader. */
	readonly size?: Size | undefined;
	/** The workspace it is from. Not said where its creature stands. */
	readonly where?: string | undefined;
	readonly end?: ReactNode;
}) {
	const links = useLinks();
	const workspace =
		where === undefined || mark?.kind === "working" ? null : (
			<span className={styles.where} data-your-move-where="">
				{where}
			</span>
		);
	const from =
		size === undefined ? (
			workspace
		) : (
			<span className={styles.sized}>
				{workspace}
				<SizeSquares size={size} />
			</span>
		);
	const inside = (
		<>
			<span aria-hidden={mark?.kind === "place" ? undefined : "true"} className={styles.mark} data-your-move-mark="">
				{mark?.kind === "calls" ? <b>!</b> : null}
				{mark?.kind === "broken" ? <b data-broken="">!</b> : null}
				{mark?.kind === "place" ? <i>{mark.place}</i> : null}
				{mark?.kind === "working" ? <CreaturePicture chat={mark.chat} doing={mark.doing} /> : null}
			</span>
			<span className={styles.words}>
				<span className={styles.name}>{name}</span>
				{line === "" ? null : <span className={styles.line}>{line}</span>}
			</span>
			{going === undefined ? null : (
				<span className={styles.going} data-working={mark?.kind === "working" ? "" : undefined}>
					{going.words}
					{going.since === undefined ? null : <TimeAgo at={going.since} />}
				</span>
			)}
			{end ? null : from}
		</>
	);
	return (
		<div
			className={styles.row}
			data-open={open ? "" : undefined}
			data-your-move-row={session}
			data-your-move-work={work}
		>
			{onOpen !== undefined ? (
				<button aria-expanded={open} className={styles.press} onClick={onOpen} type="button">
					{inside}
				</button>
			) : session === undefined ? null : (
				<a
					className={styles.press}
					draggable={false}
					href={href ?? links.href({ kind: "workspace", workspace: session })}
					onClick={() => goAlongTo(session)}
				>
					{inside}
				</a>
			)}
			{end}
			{end ? from : null}
		</div>
	);
}

const SIZE_WORDS = { 1: "small", 2: "medium", 3: "big" } as const satisfies Record<Size, string>;

function SizeSquares({ size }: { readonly size: Size }) {
	const { t } = useMessages(messages);
	const words = t(SIZE_WORDS[size]);
	return (
		<span aria-label={words} className={styles.size} data-your-move-size="" role="img" title={words}>
			{[1, 2, 3].map((square) => (
				<i data-filled={square <= size ? "" : undefined} key={square} />
			))}
		</span>
	);
}

/** A chat's line, which leads to it. `name`: of the work it does, if that is known. */
export function ThreadRow({
	thread: { session, name: chat },
	name = chat,
	line,
	mark,
	words,
	since,
	settle,
	settling,
	where,
	end,
}: {
	readonly thread: Thread;
	readonly name?: string | undefined;
	readonly line: string;
	readonly mark?: Mark;
	/** What it is doing. */
	readonly words?: string;
	readonly since: EpochMs | undefined;
	readonly settle: (() => void) | undefined;
	/** Whether one is being settled now: a press would be lost. */
	readonly settling: boolean;
	readonly where?: string | undefined;
	/** What stands at its end where it can't be settled. */
	readonly end?: ReactNode;
}) {
	const { t } = useMessages(messages);
	return (
		<Row
			end={
				settle === undefined ? (
					end
				) : (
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
			going={since === undefined && words === undefined ? undefined : { words, since }}
			line={line}
			mark={mark}
			name={name}
			session={session}
			where={where}
		/>
	);
}
