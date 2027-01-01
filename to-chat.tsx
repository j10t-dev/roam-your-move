// The way from a question to the chat that asked it: at the question itself, lit up, where that stands in the chat. Roam's
// Inbox goes the same way ("Open in session"); the address is Roam's own link to one message.

import type { RequestView, SessionId } from "@earendil-works/pi-roam/v1";
import { useComponent, useLinks } from "@earendil-works/pi-roam/v1/web";
import { TranscriptEntryLink, type TranscriptEntryLinkProps } from "@earendil-works/pi-roam/v1/web/transcript";
import type { ReactNode } from "react";

/** A question's own message in a chat, a subagent's among them. */
export type AskedAt = Pick<TranscriptEntryLinkProps, "session" | "conversation" | "entry">;

/** Where `view` stands in a chat; `undefined`: in none, or in none the reader may open now. */
export function askedAt({ conversation }: RequestView): AskedAt | undefined {
	const entry = Number(conversation?.entry);
	if (conversation === undefined || !Number.isSafeInteger(entry) || entry < 1) return undefined;
	// Casts: Roam answers both as the texts of the ids its link takes.
	return {
		session: conversation.session,
		conversation: conversation.key as AskedAt["conversation"],
		entry: entry as AskedAt["entry"],
	};
}

/** Draws `children` with the address of the question in its chat, or else of the chat (`exact: false`). */
export function ToChat({
	at,
	session,
	children,
}: {
	readonly at: AskedAt | undefined;
	readonly session: SessionId;
	readonly children: (href: string, exact: boolean) => ReactNode;
}) {
	const links = useLinks();
	const EntryLink = useComponent(TranscriptEntryLink);
	return at !== undefined && EntryLink !== undefined ? (
		<EntryLink {...at}>{(href) => children(href, true)}</EntryLink>
	) : (
		children(links.href({ kind: "workspace", workspace: session }), false)
	);
}
