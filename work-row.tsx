// A piece of work on the list: its line, and under it once pressed what it is; and the box that adds one.

import { Button, Field, Input, Menu } from "@earendil-works/elanor-react";
import type { Context, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { ErrorLine, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { createContext, type KeyboardEvent, useContext, useId, useState } from "react";
import { keepAddTo, lastAddTo } from "./add-to.ts";
import type { Shown, Work, YourMoveId } from "./contract.ts";
import styles from "./list.module.css";
import { messages } from "./messages.ts";
import { newWorkId } from "./new-work-id.ts";
import { OpenedRow } from "./opened-row.tsx";
import { purposeOf } from "./progress.ts";
import { type Mark, Row } from "./rows.tsx";
import type { Thread } from "./threads.ts";
import type { Plan } from "./use-parts.ts";

/** Which row of work is open, and what opens another in its place. */
export const OpenRow = createContext<readonly [string | undefined, (row: string | undefined) => void]>([
	undefined,
	() => undefined,
]);

/** What a piece of work's row is drawn with. */
type WorkRowProps = {
	readonly work: Work;
	/** Its place in the order of the work; `undefined`: it has none. */
	readonly place?: number;
	/** What the person answered, where its chat is at work on that. */
	readonly said?: string | undefined;
	/** The chat at it now, and what that is doing. */
	readonly at?:
		| {
				readonly thread: Thread;
				readonly mark: Mark;
				/** What it is doing: in its agent's few words, or none, and as Roam sees it. */
				readonly said: string;
				/** All its agent says of it, however long. */
				readonly all: string;
				readonly roams: string;
				/** How far it has got, where its agent says so. */
				readonly count: string | undefined;
				/** When its agent last said what it is doing. */
				readonly saidAt: number | undefined;
		  }
		| undefined;
	/** Moves it one place; `undefined`: it can't. */
	readonly moveUp?: (() => void) | undefined;
	readonly moveDown?: (() => void) | undefined;
	/** The person has put it off. */
	readonly onPutOff?: () => void;
	/** The workspace it is from. */
	readonly where?: string | undefined;
	/** What it shows once it is opened. */
	readonly shows: Shown | undefined;
	/** The name of the work it waits for. */
	readonly waitsFor?: string | undefined;
	/** Whether the coordinator was told of it. */
	readonly isTold?: boolean;
	readonly names: ReadonlyMap<WorkspaceId, string>;
	readonly plan: Plan | undefined;
};

/** See the file's head. */
export function WorkRow({
	work,
	place,
	said,
	at,
	moveUp,
	moveDown,
	onPutOff,
	where,
	shows,
	waitsFor,
	isTold = false,
	names,
	plan,
}: WorkRowProps) {
	const { t } = useMessages(messages);
	const own = useId();
	const [openRow, setOpenRow] = useContext(OpenRow);
	const open = openRow === own;
	const chat = work.chats.map((one) => names.get(one)).find((name) => name !== undefined);
	const holder = chat ?? (isTold ? t("coordinator") : undefined);
	const line = useLine(work) || at?.roams || (holder === undefined ? "" : t("hasIt", holder));
	// What the person answered stands there until the agent says what it makes of it.
	const now = said !== undefined && at?.saidAt === undefined ? t("said", said) : at?.said;
	const shown = now || line;
	const going =
		at === undefined ? undefined : at.count === undefined ? { since: at.thread.since } : { words: at.count };
	return (
		<>
			<Row
				going={place === undefined ? undefined : going}
				line={open ? "" : shown}
				mark={at?.mark ?? (place === undefined ? undefined : { kind: "place", place })}
				name={work.title}
				onOpen={() => setOpenRow(open ? undefined : own)}
				open={open}
				session={at?.thread.session ?? work.chats[0]}
				where={where}
				work={work.id}
			/>
			{open ? (
				<OpenedRow
					at={at && { session: at.thread.session, line: at.all || at.roams, count: at.count }}
					isTold={isTold}
					moveDown={moveDown}
					moveUp={moveUp}
					names={names}
					onPutOff={onPutOff}
					plan={plan}
					shows={shows}
					waitsFor={waitsFor}
					work={work}
				/>
			) : null}
		</>
	);
}

/** What is said under a piece of work's name: what it is for, or what became of it. */
function useLine({ standing, note }: Work): string {
	const { t } = useMessages(messages);
	switch (standing.kind) {
		case "open":
		case "in-use":
		case "waiting":
		case "parked":
			return purposeOf(note);
		case "done":
			return t(standing.by === "person" ? "saidGood" : "done");
	}
}

/** A workspace's list that takes work. `placeOf`: where a piece of it stands in the queue, once it does. */
export type AddTo = {
	readonly list: YourMoveId;
	readonly name: string;
	readonly plan: Plan;
	readonly placeOf: (id: string) => number | undefined;
};

/**
 * A box that adds work at the end of what is open in one of `to`. `beside`: that of the chat it stands beside, which it
 * begins with; on a page of its own it begins with the one chosen last. As the workspaces take
 * turns, that can be far from the box: it says where, and leads there.
 */
export function AddWork({ to, beside }: { readonly to: readonly AddTo[]; readonly beside: YourMoveId | undefined }) {
	const { t } = useMessages(messages);
	const [title, setTitle] = useState("");
	const [chosen, setChosen] = useState<string | undefined>(() => beside ?? lastAddTo());
	const [last, setLast] = useState<{ readonly id: string; readonly in: YourMoveId }>();
	const lastIn = to.find(({ list }) => list === last?.in);
	const place = lastIn?.placeOf(last?.id ?? "");
	const into = to.find(({ list }) => list === chosen) ?? to[0];
	const action = useAction(into?.plan);
	if (into === undefined) return null;
	const add = async (): Promise<void> => {
		const named = title.trim();
		if (named === "") return;
		const added = { id: newWorkId(named, crypto.randomUUID()), title: named };
		if ((await action.run((ctx: Context) => into.plan.change(added, ctx))).kind === "done") {
			setTitle("");
			setLast({ id: added.id, in: into.list });
		}
	};
	return (
		<div className={styles.add}>
			<div className={styles.addBox}>
				<Field.Root>
					<Input
						aria-label={t("add")}
						data-your-move-add=""
						disabled={action.pending}
						enterKeyHint="done"
						maxLength={200}
						onKeyDown={(event: KeyboardEvent) => {
							// One line: Enter adds on a touch screen too.
							if (event.key === "Enter" && !event.nativeEvent.isComposing) void add();
						}}
						onValueChange={setTitle}
						placeholder={t(to.length === 1 ? "addHint" : "addHintShort")}
						value={title}
					/>
				</Field.Root>
				{to.length === 1 ? null : (
					<Menu.Root>
						<Menu.Trigger
							render={
								<Button
									className={styles.addTo}
									data-your-move-add-to=""
									density="compact"
									hierarchy="tertiary"
								/>
							}
						>
							{t("addTo", into.name)}
						</Menu.Trigger>
						<Menu.Portal>
							<Menu.Positioner align="end" sideOffset={4}>
								<Menu.Popup>
									{to.map(({ list, name }) => (
										<Menu.Item
											data-your-move-add-to-name={name}
											key={list}
											onClick={() => {
												setChosen(list);
												keepAddTo(list);
											}}
										>
											{name}
										</Menu.Item>
									))}
								</Menu.Popup>
							</Menu.Positioner>
						</Menu.Portal>
					</Menu.Root>
				)}
			</div>
			{last === undefined || place === undefined ? null : (
				<div className={styles.added} data-your-move-added={last.id}>
					<output>{t("addedAs", place, to.length === 1 ? undefined : lastIn?.name)}</output>
					<Button
						aria-label={t("showAdded", place)}
						density="compact"
						hierarchy="tertiary"
						onClick={() => {
							const row = document.querySelector(`[data-your-move-queued] [data-your-move-work="${last.id}"]`);
							row?.scrollIntoView({ block: "center" });
							row?.querySelector("button")?.focus({ preventScroll: true, focusVisible: true } as FocusOptions);
						}}
					>
						{t("show")}
					</Button>
				</div>
			)}
			<ErrorLine text={action.error} />
		</div>
	);
}
