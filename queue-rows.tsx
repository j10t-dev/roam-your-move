// What comes next, over all workspaces, in the order the person gave it or Roam assumes. A row is moved by hand, or under it.

import { Button } from "@earendil-works/elanor-react";
import { ErrorLine, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useContext, useEffect, useState } from "react";
import type { Work, YourMoveId } from "./contract.ts";
import type { Part } from "./every-part.tsx";
import styles from "./list.module.css";
import { messages } from "./messages.ts";
import { UnderRow, useDoing } from "./part-rows.tsx";
import { afterMove, moveIn, type QueuePart, queueOf } from "./queue.ts";
import { placeWhile, useReorder } from "./use-reorder.ts";
import { AddWork, OpenRow, WorkRow } from "./work-row.tsx";

/** How long the lists may take to say what was written to them. */
const CATCH_UP_MS = 2_000;

const orderOf = (parts: readonly QueuePart[]) =>
	queueOf(parts)
		.map(({ part, id }) => `${part} ${id}`)
		.join("|");

/** What work that waits is waiting for: the name of other work here, or as it was put. */
function nameOf(all: readonly Work[], standing: Work["standing"]): string | undefined {
	if (standing.kind !== "waiting") return undefined;
	return all.find(({ id }) => id === standing.for)?.title ?? standing.for;
}

const sameWork = (one: QueuePart, other: QueuePart | undefined) =>
	other !== undefined &&
	one.ids.length === other.ids.length &&
	other.ids.every((id) => one.ids.includes(id) && one.away.has(id) === other.away.has(id));

/** Work the person has just put off, and where it stood. */
type PutOff = { readonly list: YourMoveId; readonly id: string; readonly at: number };

/** See the file's head. `whereOf`: what names a part's workspace at a row. */
export function QueueRows({
	parts,
	beside,
	whereOf,
}: {
	readonly parts: readonly Part[];
	/** The list of the chat it all stands beside; `undefined`: it is a page of its own. */
	readonly beside: YourMoveId | undefined;
	readonly whereOf: (part: Part) => string | undefined;
}) {
	const { t } = useMessages(messages);
	const doing = useDoing();
	const [, setOpenRow] = useContext(OpenRow);
	const action = useAction(parts.find(({ plan }) => plan !== undefined)?.plan);
	const held = parts.map(({ board, work, ranks }): QueuePart => {
		const going = new Set(board.going.map((one) => one.work.id));
		const ids = work.filter(({ id, standing }) => standing.kind !== "done" || going.has(id)).map(({ id }) => id);
		return { ids, away: new Set(ids.filter((id) => !going.has(id))), ranks };
	});
	// As the person left it: what they move next counts from there, however long the lists take to say so too.
	const [ahead, setAhead] = useState<readonly QueuePart[]>();
	const isCaughtUp = ahead !== undefined && orderOf(ahead) === orderOf(held);
	const isWriting = action.pending;
	useEffect(() => {
		if (ahead === undefined || isWriting) return;
		// Someone else may have changed the order meanwhile: then the lists are right.
		const timer = setTimeout(() => setAhead(undefined), isCaughtUp ? 0 : CATCH_UP_MS);
		return () => clearTimeout(timer);
	}, [ahead, isWriting, isCaughtUp]);
	// What has come or gone since is so at once.
	const isSameWork = ahead?.every((one, at) => sameWork(one, held[at])) ?? false;
	const queued = ahead !== undefined && isSameWork ? ahead : held;
	const shown = queueOf(queued);
	const move = (from: number, to: number) => {
		const moved = moveIn(queued, from, to);
		const plan = moved && parts[moved.part]?.plan;
		if (moved === undefined || plan === undefined) return;
		setAhead(afterMove(queued, moved));
		void action
			.overlap((ctx) =>
				Promise.all([
					...[...moved.ranks].map(([part, ranks]) => parts[part]?.plan?.rank({ ranks }, ctx)),
					moved.beside && plan.change({ id: moved.id, ...moved.beside }, ctx),
				]),
			)
			.then(({ kind }) => kind !== "done" && setAhead(undefined));
	};
	const [putOff, setPutOff] = useState<PutOff>();
	const gone = parts.find(({ at }) => at.list === putOff?.list);
	const goneWork = gone?.work.find(({ id, standing }) => id === putOff?.id && standing.kind === "parked");
	const { dragged, take, rows } = useReorder({ onBegin: () => setOpenRow(undefined), onMove: move });
	const queueRows: readonly ReactNode[] = shown.map(({ part: index, id }, at) => {
		const part = parts[index]!;
		const going = part.board.going.find(({ work }) => work.id === id);
		if (going === undefined) return null;
		const { work, thread, said } = going;
		const { place, by } = placeWhile(dragged, at);
		return (
			<div
				className={styles.queued}
				data-dragged={dragged?.from === at ? "" : undefined}
				data-moving={dragged === undefined ? undefined : ""}
				data-your-move-queued=""
				key={`${part.at.list} ${id}`}
				onPointerDown={part.plan === undefined ? undefined : take(at)}
				style={by === 0 ? undefined : { translate: `0 ${by}px` }}
			>
				<WorkRow
					at={thread && { ...doing(part, thread), thread }}
					moveDown={part.plan && at < shown.length - 1 ? () => move(at, at + 1) : undefined}
					moveUp={part.plan && at > 0 ? () => move(at, at - 1) : undefined}
					onPutOff={() => setPutOff({ list: part.at.list, id, at })}
					isTold={part.told.includes(work.id)}
					names={part.names}
					place={place + 1}
					plan={part.plan}
					said={said}
					shows={part.shows[work.id]}
					waitsFor={nameOf(part.work, work.standing)}
					where={whereOf(part)}
					work={work}
				/>
				<UnderRow of={work} part={part} />
			</div>
		);
	});
	const goneAt = goneWork && putOff && Math.min(putOff.at, shown.length);
	const notice = (
		<div className={styles.added} data-your-move-gone={goneWork?.id} key="gone">
			<output>{t("isOnHold", goneWork?.title ?? "")}</output>
			<Button
				density="compact"
				disabled={action.pending}
				hierarchy="tertiary"
				onClick={() =>
					void action.run((ctx) => gone?.plan?.change({ id: goneWork?.id ?? "", standing: "open" }, ctx))
				}
			>
				{t("takeBack")}
			</Button>
		</div>
	);
	return (
		<>
			<ErrorLine text={action.error} />
			<div ref={rows}>{goneAt === undefined ? queueRows : queueRows.toSpliced(goneAt, 0, notice)}</div>
			{dragged === undefined ? null : <output className={styles.unseen}>{t("movesTo", dragged.to + 1)}</output>}
			<AddWork
				beside={beside}
				key={beside}
				to={parts.flatMap(({ at, name, plan }, part) => {
					const placeOf = (id: string) =>
						shown.findIndex((one) => one.part === part && one.id === id) + 1 || undefined;
					return plan === undefined ? [] : [{ list: at.list, name, plan, placeOf }];
				})}
			/>
		</>
	);
}
