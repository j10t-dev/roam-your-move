// "Later" on a question, wherever another plugin shows it: puts off what the question is about, until a time of the
// reader's. Where that is done it says until when, and ends it.

import { Button } from "@earendil-works/elanor-react";
import type { RequestId, SessionId } from "@earendil-works/pi-roam/v1";
import { ErrorLine, useAction, useMessages, useThing } from "@earendil-works/pi-roam/v1/web";
import { YourMoveKind } from "./contract.ts";
import type { LaterProps } from "./contract.web.ts";
import styles from "./list.module.css";
import { messages } from "./messages.ts";
import type { Place } from "./place.ts";
import { snoozeFor, snoozeOfCall } from "./snooze.ts";
import { SnoozeMenu } from "./snooze-menu.tsx";
import { useMinute, usePlace } from "./use-parts.ts";

const WORK = ["work", "snoozes"] as const;

/** See the file's head; nothing where the chat has no list, or the reader may not change it. */
export function LaterButton({ session, request }: LaterProps) {
	const hold = usePlace(session);
	return hold.kind === "ready" ? <LaterIn place={hold} request={request} session={session} /> : null;
}

function LaterIn({
	place: { place, list },
	session,
	request,
}: {
	readonly place: Place;
	readonly session: SessionId;
	readonly request: RequestId;
}) {
	const { t } = useMessages(messages);
	const held = useThing(YourMoveKind, place, list, WORK);
	const plan = held.kind === "ready" ? held.held.can.plan : undefined;
	const action = useAction(plan);
	const now = useMinute();
	if (held.kind !== "ready" || plan === undefined) return null;
	const { work, snoozes } = held.held.data;
	const toDo = work.filter(({ chats, standing }) => standing.kind !== "done" && chats.includes(session));
	// As in the list: where nobody said which, it is about the one piece of work its chat still does.
	const about = work.find(({ questions }) => questions.includes(request)) ?? (toDo.length === 1 ? toDo[0] : undefined);
	const call = { work: about, session, request };
	const snooze = snoozeFor(call, { snoozes, work }, now);
	const of = snoozeOfCall(call);
	if (of === undefined) return null;
	return (
		<span className={styles.later} data-your-move-later="">
			{snooze === undefined ? (
				<SnoozeMenu onPick={(until) => void action.run((ctx) => plan.snooze({ of, until }, ctx))} />
			) : (
				<>
					<span>{t("snoozedUntil", snooze.until)}</span>
					<Button
						data-your-move-wake=""
						disabled={action.pending}
						hierarchy="tertiary"
						onClick={() => void action.run((ctx) => plan.wake({ of: snooze.of }, ctx))}
					>
						{t("wake")}
					</Button>
				</>
			)}
			{action.error === undefined ? null : <ErrorLine text={action.error} />}
		</span>
	);
}
