// The list's lines: a creature, a name, where it stands and since when.

import { Button } from "@earendil-works/elanor-react";
import type { EpochMs, SessionId } from "@earendil-works/pi-roam/v1";
import { useLinks, useMessages } from "@earendil-works/pi-roam/v1/web";
import { TimeAgo } from "@earendil-works/pi-roam/v1/web/sessions";
import type { ReactNode } from "react";
import type { Pose } from "./creature.ts";
import { CreaturePicture } from "./creature-picture.tsx";
import styles from "./list.module.css";
import { messages } from "./messages.ts";
import type { Thread } from "./threads.ts";

/** One line of the list: who, what, since when. Pressing it opens what is under it, or the thread. */
export function Row({
	session,
	name,
	line,
	at,
	pose,
	work,
	mine = false,
	open = false,
	onOpen,
	end,
}: {
	readonly session: SessionId | undefined;
	readonly name: string;
	readonly line: string;
	/** Since when; `undefined`: nothing to say. */
	readonly at?: EpochMs;
	/** How the chat's creature stands; `undefined`: no chat, and nothing in its place. */
	readonly pose?: Pose;
	/** The piece of work the line is about. */
	readonly work?: string;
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
			{pose === undefined ? null : session === undefined ? (
				<span className={styles.noCreature} />
			) : (
				<CreaturePicture pose={pose} session={session} />
			)}
			<span className={styles.words}>
				<span className={styles.name}>{name}</span>
				<span className={mine ? styles.mine : styles.line}>{line}</span>
			</span>
			{at === undefined ? null : <TimeAgo at={at} className={styles.time} />}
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
				<a className={styles.press} href={links.href({ kind: "workspace", workspace: session })}>
					{inside}
				</a>
			)}
			{end}
		</div>
	);
}

/** A chat's line, which leads to it. `name`: of the work it does, if that is known. */
export function ThreadRow({
	thread: { session, name: chat, touchedAt },
	name = chat,
	line,
	pose,
	mine,
	settle,
	settling,
}: {
	readonly thread: Thread;
	readonly name?: string;
	readonly line: string;
	readonly pose: Pose;
	/** Whether the line is something the reader is to do. */
	readonly mine: boolean;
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
			mine={mine}
			name={name}
			pose={pose}
			session={session}
		/>
	);
}
