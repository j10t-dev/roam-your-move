// A piece of work on the list: its line, and under it once pressed its note, its chats and what can be done with it.

import { Button, Field, IconButton, Input, TextArea } from "@earendil-works/elanor-react";
import { type Context, sessionOf, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
	ErrorLine,
	ExpandLessIcon,
	ExpandMoreIcon,
	useAction,
	useLinks,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { type KeyboardEvent, useState } from "react";
import type { Work, WorkChange } from "./contract.ts";
import type { Pose } from "./fella.tsx";
import styles from "./list.module.css";
import { messages } from "./messages.ts";
import { newWorkId } from "./new-work-id.ts";
import { Row } from "./rows.tsx";
import { isSendKey } from "./send-key.ts";
import type { Thread } from "./threads.ts";
import type { Plan } from "./use-parts.ts";

/** What a piece of work's row is drawn with. */
type WorkRowProps = {
	readonly work: Work;
	/** The chat at it now. */
	readonly thread?: Thread | undefined;
	/** The work it can be moved above or below; `undefined`: it can't. */
	readonly above?: string | undefined;
	readonly below?: string | undefined;
	readonly names: ReadonlyMap<WorkspaceId, string>;
	readonly plan: Plan | undefined;
};

/** See the file's head. */
export function WorkRow({ work, thread, above, below, names, plan }: WorkRowProps) {
	const { t } = useMessages(messages);
	const [open, setOpen] = useState(false);
	const action = useAction(plan);
	const change = (fields: Omit<WorkChange, "id">) =>
		plan && (() => void action.run((ctx) => plan.change({ id: work.id, ...fields }, ctx)));
	const mover = (to: Omit<WorkChange, "id"> | undefined, name: string, Icon: typeof ExpandLessIcon) =>
		to && (
			<IconButton
				aria-label={name}
				density="compact"
				disabled={action.pending}
				hierarchy="tertiary"
				onClick={change(to)}
			>
				<Icon />
			</IconButton>
		);
	return (
		<>
			<Row
				end={
					plan && (
						<>
							{mover(
								above === undefined ? undefined : { before: above },
								t("moveUp", work.title),
								ExpandLessIcon,
							)}
							{mover(
								below === undefined ? undefined : { after: below },
								t("moveDown", work.title),
								ExpandMoreIcon,
							)}
						</>
					)
				}
				line={useStandingWords(work, thread)}
				name={work.title}
				onOpen={() => setOpen(!open)}
				open={open}
				pose={poseOf(work, thread)}
				session={thread?.session ?? work.chats[0]}
				work={work.id}
			/>
			<ErrorLine text={action.error} />
			{open ? <Details change={change} names={names} plan={plan} work={work} /> : null}
		</>
	);
}

function useStandingWords({ standing, note }: Work, thread: Thread | undefined): string {
	const { t } = useMessages(messages);
	switch (standing.kind) {
		case "open":
			return thread === undefined ? t("nobody") : note.split("\n", 1)[0] || t("building");
		case "in-use":
			return t("using");
		case "parked":
			return t("parked");
		case "waiting":
			return t("waitsFor", standing.for);
		case "done":
			return t(standing.by === "person" ? "saidGood" : "done");
	}
}

function poseOf({ standing }: Work, thread: Thread | undefined): Pose | undefined {
	switch (standing.kind) {
		case "open":
			return thread === undefined ? "asleep" : "working";
		case "in-use":
			return "finished";
		case "parked":
		case "waiting":
			return "asleep";
		case "done":
			return undefined;
	}
}

function Details({
	work,
	names,
	plan,
	change,
}: Pick<WorkRowProps, "work" | "names" | "plan"> & {
	readonly change: (fields: Omit<WorkChange, "id">) => (() => void) | undefined;
}) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const [edits, setEdits] = useState(false);
	if (edits && plan !== undefined) return <EditWork done={() => setEdits(false)} plan={plan} work={work} />;
	const { kind } = work.standing;
	return (
		<div className={styles.details} data-your-move-details={work.id}>
			{work.note === "" ? null : <p className={styles.noteText}>{work.note}</p>}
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
						{kind === "in-use" ? <Act onPress={change({ standing: "done" })} words={t("itsGood")} /> : null}
						{kind === "open" ? <Act onPress={change({ standing: "parked" })} words={t("putOff")} /> : null}
						{kind === "parked" || kind === "waiting" || kind === "done" ? (
							<Act onPress={change({ standing: "open" })} words={t("takeUp")} />
						) : null}
						<Act onPress={() => setEdits(true)} words={t("edit")} />
						<Remove plan={plan} work={work} />
					</>
				)}
			</div>
		</div>
	);
}

function Act({ words, onPress }: { readonly words: string; readonly onPress: (() => void) | undefined }) {
	return (
		<Button density="compact" hierarchy="secondary" onClick={onPress}>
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

/** A box that adds work at the end of what is open. */
export function AddWork({ plan }: { readonly plan: Plan }) {
	const { t } = useMessages(messages);
	const [title, setTitle] = useState("");
	const action = useAction(plan);
	const add = async (): Promise<void> => {
		const named = title.trim();
		if (named === "") return;
		const added = { id: newWorkId(named, crypto.randomUUID()), title: named };
		if ((await action.run((ctx: Context) => plan.change(added, ctx))).kind === "done") setTitle("");
	};
	return (
		<div className={styles.add}>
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
					placeholder={t("addHint")}
					value={title}
				/>
			</Field.Root>
			<ErrorLine text={action.error} />
		</div>
	);
}
