// A piece of work once its row is pressed: what it is in a sentence, the thing itself where it has one to show, where it
// stands, and at the end what is done with it. Each part is set apart; what is used rarely is behind the dots.

import { Button, Menu } from "@earendil-works/elanor-react";
import { type SessionId, sessionOf, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { ErrorLine, useAction, useLinks, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Shown, Work, WorkChange } from "./contract.ts";
import { EditWork } from "./edit-work.tsx";
import styles from "./list.module.css";
import { messages } from "./messages.ts";
import { purposeOf } from "./progress.ts";
import { ShownThing } from "./shown-thing.tsx";
import type { Plan } from "./use-parts.ts";

/** What `OpenedRow` is drawn with. */
type OpenedRowProps = {
	readonly work: Work;
	/** The chat at it now, and what that says of it; `undefined`: none is. */
	readonly at: { readonly session: SessionId; readonly line: string; readonly count: string | undefined } | undefined;
	readonly shows: Shown | undefined;
	/** Who has it, where no chat of its own is known: the coordinator, if it was told. */
	readonly isTold: boolean;
	/** What it waits for, by its name. */
	readonly waitsFor: string | undefined;
	readonly names: ReadonlyMap<WorkspaceId, string>;
	readonly plan: Plan | undefined;
	/** Moves it one place; `undefined`: it can't. */
	readonly moveUp: (() => void) | undefined;
	readonly moveDown: (() => void) | undefined;
	/** The person has put it on hold. */
	readonly onPutOff: (() => void) | undefined;
};

/** See the file's head. */
export function OpenedRow({
	work,
	at,
	shows,
	isTold,
	waitsFor,
	names,
	plan,
	moveUp,
	moveDown,
	onPutOff,
}: OpenedRowProps) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const action = useAction(plan);
	const stands = useStands();
	const [step, setStep] = useState<"edit" | "remove">();
	const opened = useRef<HTMLDivElement>(null);
	const allInSight = useCallback(() => intoSight(opened.current), []);
	// biome-ignore lint/correctness/useExhaustiveDependencies: back from the boxes it unfolds anew
	useEffect(allInSight, [step === "edit"]);
	if (step === "edit" && plan !== undefined)
		return <EditWork done={() => setStep(undefined)} plan={plan} work={work} />;
	const change = (fields: Omit<WorkChange, "id">) =>
		void action.run((ctx) => plan?.change({ id: work.id, ...fields }, ctx));
	const says = work.note.split("\n").slice(1).join("\n").trim() || purposeOf(work.note);
	const { kind } = work.standing;
	return (
		<div className={styles.opened} data-your-move-details={work.id} ref={opened}>
			{says === "" ? null : <p className={styles.noteText}>{says}</p>}
			{shows === undefined ? null : <ShownThing key={shows.thing} onSized={allInSight} shown={shows} />}
			<div data-your-move-stands="">
				<h4>{t("stands")}</h4>
				<p className={styles.noteText}>{stands({ work, at, isTold, waitsFor, names })}</p>
			</div>
			<ErrorLine text={action.error} />
			<div className={styles.acts}>
				{work.chats.map((chat) => {
					const name = names.get(chat);
					return name === undefined ? null : (
						<Act
							key={chat}
							onPress={() => links.open({ kind: "workspace", workspace: sessionOf(chat) })}
							words={t("openChat", name)}
						/>
					);
				})}
				{moveUp === undefined ? null : <Act isByKeys onPress={moveUp} words={t("moveUp")} />}
				{moveDown === undefined ? null : <Act isByKeys onPress={moveDown} words={t("moveDown")} />}
				{plan === undefined ? null : step === "remove" ? (
					<>
						<Button
							density="compact"
							disabled={action.pending}
							hierarchy="secondary"
							onClick={() => void action.run((ctx) => plan.remove({ id: work.id }, ctx))}
							semantic="negative"
						>
							{t("removeSure")}
						</Button>
						<Act onPress={() => setStep(undefined)} words={t("cancel")} />
					</>
				) : (
					<Menu.Root>
						<Menu.Trigger
							render={
								<Button
									aria-label={t("more", work.title)}
									className={styles.dots}
									data-your-move-more=""
									density="compact"
									hierarchy="tertiary"
								/>
							}
						>
							•••
						</Menu.Trigger>
						<Menu.Portal>
							<Menu.Positioner align="end" sideOffset={4}>
								<Menu.Popup>
									{kind === "in-use" ? (
										<Menu.Item onClick={() => change({ standing: "done" })}>{t("itsGood")}</Menu.Item>
									) : null}
									{kind === "open" ? (
										<Menu.Item
											onClick={() => {
												change({ standing: "parked" });
												onPutOff?.();
											}}
										>
											{t("putOff")}
										</Menu.Item>
									) : null}
									{kind === "parked" || kind === "waiting" || kind === "done" ? (
										<Menu.Item onClick={() => change({ standing: "open" })}>
											{t(kind === "parked" ? "toNextUp" : "takeUp")}
										</Menu.Item>
									) : null}
									<Menu.Item onClick={() => setStep("edit")}>{t("edit")}</Menu.Item>
									<Menu.Item onClick={() => setStep("remove")}>{t("remove")}</Menu.Item>
								</Menu.Popup>
							</Menu.Positioner>
						</Menu.Portal>
					</Menu.Root>
				)}
			</div>
		</div>
	);
}

/** Brings what has just opened into sight: pressed near the lower edge, a row would unfold below it. */
function intoSight(opened: HTMLElement | null): void {
	opened?.scrollIntoView({ block: "nearest" });
}

/** Where a piece of work stands, in a sentence: read from its chats and what was decided, so nobody keeps it. */
function useStands() {
	const { t } = useMessages(messages);
	return ({
		work,
		at,
		isTold,
		waitsFor,
		names,
	}: Pick<OpenedRowProps, "work" | "at" | "isTold" | "waitsFor" | "names">): string => {
		const { standing, chats } = work;
		if (at !== undefined) return t("standsAtWork", names.get(at.session) ?? t("aChat"), at.line, at.count);
		const holder = chats.map((chat) => names.get(chat)).find((name) => name !== undefined);
		switch (standing.kind) {
			case "open":
				if (holder !== undefined) return t("standsRests", holder);
				return t(isTold ? "standsTold" : "standsNobody");
			case "waiting":
				return t("waitsFor", waitsFor ?? standing.for);
			case "in-use":
				return t("standsInUse");
			case "parked":
				return t("standsOnHold");
			case "done":
				return t(standing.by === "person" ? "saidGood" : "done");
		}
	};
}

/** `isByKeys`: seen only once the keyboard is on it, as there is a better way by hand. */
function Act({
	words,
	onPress,
	isByKeys = false,
}: {
	readonly words: string;
	readonly onPress: () => void;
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
