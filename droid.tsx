// A workspace's droid for other plugins, so that it is drawn in one place: awake and still.

import type { SessionId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { useWorkspace } from "@earendil-works/pi-roam/v1/web";
import type { DroidProps } from "./contract.web.ts";
import { BODY_SIZE, bodyUrl, workspaceLooks } from "./creature.ts";
import { useCoordinator, usePlace } from "./use-parts.ts";

const INFO = ["info"] as const;

/** See `DroidProps`; nothing where that workspace can't be known. Decorative: the words beside it say whose it is. */
export function WorkspaceDroid(of: DroidProps) {
	return "workspace" in of ? <DroidOf place={of.workspace} /> : <DroidOfChat session={of.session} />;
}

function DroidOfChat({ session }: { readonly session: SessionId }) {
	const hold = usePlace(session);
	return hold.kind === "ready" ? <DroidOf place={hold.place} /> : null;
}

/** The droid of the workspace right above `session`, with or without a list, where that is its main chat. */
export function MainChatDroid({ session }: { readonly session: SessionId }) {
	const chat = useWorkspace(session, INFO);
	const place = chat.kind === "ready" ? chat.held.data.info.parent : null;
	return place === null ? null : <DroidOfMain place={place} session={session} />;
}

function DroidOfMain({ place, session }: { readonly place: WorkspaceId; readonly session: SessionId }) {
	return useCoordinator(place) === session ? <DroidOf place={place} /> : null;
}

function DroidOf({ place }: { readonly place: WorkspaceId }) {
	const workspace = useWorkspace(place, INFO);
	if (workspace.kind !== "ready") return null;
	return <img alt="" src={bodyUrl(workspaceLooks(place, workspace.held.data.info.name), "awake")} {...BODY_SIZE} />;
}
