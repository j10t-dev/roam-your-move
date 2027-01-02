// A piece of work's name and note, in boxes, as the person changes them.

import { Button, Field, Input, TextArea } from "@earendil-works/elanor-react";
import type { Context } from "@earendil-works/pi-roam/v1";
import { ErrorLine, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { type KeyboardEvent, useState } from "react";
import type { Work } from "./contract.ts";
import styles from "./list.module.css";
import { messages } from "./messages.ts";
import { isSendKey } from "./send-key.ts";
import type { Plan } from "./use-parts.ts";

/** See the file's head. `done`: they are through with it. */
export function EditWork({
	work,
	plan,
	done,
}: {
	readonly work: Work;
	readonly plan: Plan;
	readonly done: () => void;
}) {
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
