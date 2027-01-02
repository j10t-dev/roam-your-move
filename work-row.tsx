// A piece of work on the list: its line, and under it once pressed its note, its chats and what can be done with it.

import { Button, Field, Input, Menu, TextArea } from "@earendil-works/elanor-react";
import { type Context, sessionOf, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { ErrorLine, useAction, useLinks, useMessages } from "@earendil-works/pi-roam/v1/web";
import { createContext, type KeyboardEvent, useContext, useId, useState } from "react";
import { keepAddTo, lastAddTo } from "./add-to.ts";
import type { Work, WorkChange, YourMoveId } from "./contract.ts";
import styles from "./list.module.css";
import { messages } from "./messages.ts";
import { newWorkId } from "./new-work-id.ts";
import { purposeOf } from "./progress.ts";
import { type Mark, Row } from "./rows.tsx";
import { isSendKey } from "./send-key.ts";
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
	isTold = false,
	names,
	plan,
}: WorkRowProps) {
	const { t } = useMessages(messages);
	const own = useId();
	const [openRow, setOpenRow] = useContext(OpenRow);
	const open = openRow === own;
	const action = useAction(plan);
	const chat = work.chats.map((one) => names.get(one)).find((name) => name !== undefined);
	const holder = chat ?? (isTold ? t("coordinator") : undefined);
	const change = (fields: Omit<WorkChange, "id">) =>
		plan && (() => void action.run((ctx) => plan.change({ id: work.id, ...fields }, ctx)));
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
				line={shown}
				mark={at?.mark ?? (place === undefined ? undefined : { kind: "place", place })}
				name={work.title}
				onOpen={() => setOpenRow(open ? undefined : own)}
				open={open}
				session={at?.thread.session ?? work.chats[0]}
				where={where}
				work={work.id}
			/>
			<ErrorLine text={action.error} />
			{open ? (
				<Details
					change={change}
					note={shown === purposeOf(work.note) ? work.note.split("\n").slice(1).join("\n").trim() : work.note}
					moveDown={moveDown}
					onPutOff={onPutOff}
					moveUp={moveUp}
					names={names}
					plan={plan}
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
			return purposeOf(note);
		case "parked":
			return t("parked");
		case "done":
			return t(standing.by === "person" ? "saidGood" : "done");
	}
}

/** Brings what has just opened into sight: pressed near the lower edge, a row would unfold below it. */
function intoSight(opened: HTMLElement | null): void {
	opened?.scrollIntoView({ block: "nearest" });
}

function Details({
	work,
	note,
	moveUp,
	moveDown,
	onPutOff,
	names,
	plan,
	change,
}: Pick<WorkRowProps, "work" | "moveUp" | "moveDown" | "onPutOff" | "names" | "plan"> & {
	/** What the row doesn't say already. */
	readonly note: string;
	readonly change: (fields: Omit<WorkChange, "id">) => (() => void) | undefined;
}) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const [edits, setEdits] = useState(false);
	if (edits && plan !== undefined) return <EditWork done={() => setEdits(false)} plan={plan} work={work} />;
	const { standing } = work;
	const { kind } = standing;
	return (
		<div className={styles.details} data-your-move-details={work.id} ref={intoSight}>
			{note === "" ? null : <p className={styles.noteText}>{note}</p>}
			{standing.kind === "waiting" ? <p className={styles.noteText}>{t("waitsFor", standing.for)}</p> : null}
			<div className={styles.acts}>
				{work.chats.map((chat) => {
					const name = names.get(chat);
					return name === undefined ? null : (
						<Button
							density="compact"
							hierarchy="secondary"
							key={chat}
							onClick={() => links.open({ kind: "workspace", workspace: sessionOf(chat) })}
						>
							{t("openChat", name)}
						</Button>
					);
				})}
				{plan === undefined ? null : (
					<>
						{moveUp === undefined ? null : <Act isByKeys onPress={moveUp} words={t("moveUp")} />}
						{moveDown === undefined ? null : <Act isByKeys onPress={moveDown} words={t("moveDown")} />}
						{kind === "in-use" ? <Act onPress={change({ standing: "done" })} words={t("itsGood")} /> : null}
						{kind === "open" ? (
							<Act
								onPress={() => {
									change({ standing: "parked" })?.();
									onPutOff?.();
								}}
								words={t("putOff")}
							/>
						) : null}
						{kind === "parked" || kind === "waiting" || kind === "done" ? (
							<Act onPress={change({ standing: "open" })} words={t(kind === "parked" ? "toNextUp" : "takeUp")} />
						) : null}
						<Act onPress={() => setEdits(true)} words={t("edit")} />
						<Remove plan={plan} work={work} />
					</>
				)}
			</div>
		</div>
	);
}

/** `isByKeys`: seen only once the keyboard is on it, as there is a better way by hand. */
function Act({
	words,
	onPress,
	isByKeys = false,
}: {
	readonly words: string;
	readonly onPress: (() => void) | undefined;
	readonly isByKeys?: boolean;
}) {
	return (
		<Button
			className={isByKeys ? styles.byKeys : undefined}
			density="compact"
			hierarchy="secondary"
			onClick={onPress}
		>
			{words}
		</Button>
	);
}

/** Takes the work off for good, at a second press. */
function Remove({ work, plan }: { readonly work: Work; readonly plan: Plan }) {
	const { t } = useMessages(messages);
	const [sure, setSure] = useState(false);
	const action = useAction(plan);
	return (
		<Button
			density="compact"
			disabled={action.pending}
			hierarchy="tertiary"
			onBlur={() => setSure(false)}
			onClick={() => (sure ? void action.run((ctx) => plan.remove({ id: work.id }, ctx)) : setSure(true))}
			semantic="negative"
		>
			{action.error ?? t(sure ? "removeSure" : "remove")}
		</Button>
	);
}

/** The work's name and note in boxes of their own. */
function EditWork({ work, plan, done }: { readonly work: Work; readonly plan: Plan; readonly done: () => void }) {
	const { t } = useMessages(messages);
	// As it was when editing began: an agent may change the name while the person writes the note.
	const [before] = useState(work);
	const [title, setTitle] = useState(before.title);
	const [note, setNote] = useState(before.note);
	const action = useAction(plan);
	const save = async (): Promise<void> => {
		if (title.trim() === "") return;
		const changes = {
			id: work.id,
			...(title === before.title ? {} : { title: title.trim() }),
			...(note === before.note ? {} : { note: note.trim() }),
		};
		if ((await action.run((ctx: Context) => plan.change(changes, ctx))).kind === "done") done();
	};
	const onKeyDown = (event: KeyboardEvent) => {
		if (event.key === "Escape") return done();
		if (!isSendKey(event.nativeEvent)) return;
		event.preventDefault();
		void save();
	};
	return (
		<div className={styles.details} data-your-move-edit={work.id}>
			<Field.Root>
				<Input
					aria-label={t("name")}
					maxLength={200}
					onKeyDown={onKeyDown}
					onValueChange={setTitle}
					value={title}
				/>
			</Field.Root>
			<Field.Root>
				<TextArea
					aria-label={t("note")}
					placeholder={t("noteHint")}
					maxLength={8_000}
					onKeyDown={onKeyDown}
					onValueChange={setNote}
					rows={2}
					value={note}
				/>
			</Field.Root>
			<ErrorLine text={action.error} />
			<div className={styles.acts}>
				<Button density="compact" onClick={() => void save()} pending={action.pending}>
					{t("save")}
				</Button>
				<Button density="compact" hierarchy="tertiary" onClick={done}>
					{t("cancel")}
				</Button>
			</div>
		</div>
	);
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
