import type { RequestId, SessionId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { plugin } from "@earendil-works/pi-roam/v1/web";

/** The list beside a chat. open-tabs knows it by this name and its piece `list`: tell it before either is renamed. */
export const YourMovePane = plugin("j10t.your-move").sidePart<"list">("list-pane");

/** What `Droid` is drawn for: a workspace, or the one whose list a chat has. */
export type DroidProps = { readonly workspace: WorkspaceId } | { readonly session: SessionId };

/** A workspace's droid, as the sidebar has it. Question cards shows it by this name. */
export const Droid = plugin("j10t.your-move").component<DroidProps>("droid");

/** The same for a workspace's main chat, and nothing for any other chat. Draw on the page shows it by this name. */
export const CoordinatorDroid = plugin("j10t.your-move").component<{ readonly session: SessionId }>(
	"coordinator-droid",
);

/** An open question, and the chat that asks it. */
export type LaterProps = { readonly session: SessionId; readonly request: RequestId };

/** "Later": puts off what a question is about. Question cards shows it by this name. */
export const Later = plugin("j10t.your-move").component<LaterProps>("later");
