// The questions the reader may answer, from their own Inbox, so the two always show the same. After badlogic's
// Coordinator (`waiting.ts`, MIT): read again at each change of the Inbox and each time the page is back online.
// A read that fails leaves the last one shown, and says so.

import { type RequestId, RequestInbox, type RequestView } from "@earendil-works/pi-roam/v1";
import { PageConnection, useAction, useHeld, useMessages, useRegistry } from "@earendil-works/pi-roam/v1/web";
import { useCallback, useEffect, useState } from "react";
import { messages } from "./messages.ts";

const READ = ["revision"] as const;
const PAGE = 100;

/** The reader's open questions as last read. `error`: why what is shown may be old, and `retry` reads again. */
export type AskedHold = {
	/** `undefined`: never read yet. */
	readonly rows: readonly RequestView[] | undefined;
	readonly error: string | undefined;
	readonly retry: () => void;
};

/** See `AskedHold`. */
export function useAsked(): AskedHold {
	const hold = useHeld(RequestInbox, {}, READ);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const revision = held?.data.revision;
	const connection = useRegistry(PageConnection);
	const connected = connection === undefined || connection === "connected";
	const { overlap } = useAction(held);
	const [rows, setRows] = useState<readonly RequestView[]>();
	const [error, setError] = useState<string>();
	const [attempt, setAttempt] = useState(0);
	// biome-ignore lint/correctness/useExhaustiveDependencies: a changed Inbox and a retry each ask for a read
	useEffect(() => {
		if (held === undefined || !connected) return;
		let current = true;
		void overlap(async (ctx) => {
			const all: RequestView[] = [];
			let after: RequestId | undefined;
			do {
				const page = await held.plain.actionablePage(
					{ limit: PAGE, ...(after === undefined ? {} : { after }) },
					ctx,
				);
				all.push(...page.rows);
				after = page.next;
			} while (after !== undefined);
			return all;
		}).then((read) => {
			if (!current) return;
			if (read.kind === "done") setRows(read.value);
			setError(read.kind === "done" ? undefined : read.error);
		});
		return () => {
			current = false;
		};
	}, [held, connected, revision, overlap, attempt]);
	const retry = useCallback(() => setAttempt((last) => last + 1), []);
	const { t } = useMessages(messages);
	// Without it the list would say for good that it loads.
	const refused = hold.kind === "failed" ? hold.error : hold.kind === "unavailable" ? t("inboxRefused") : undefined;
	return { rows, error: refused ?? error, retry };
}
