import type { SessionId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { plugin } from "@earendil-works/pi-roam/v1/web";

/** The list beside a chat. open-tabs knows it by this name and its piece `list`: tell it before either is renamed. */
export const YourMovePane = plugin("j10t.your-move").sidePart<"list">("list-pane");

/** What `Droid` is drawn for: a workspace, or the one whose list a chat has. */
export type DroidProps = { readonly workspace: WorkspaceId } | { readonly session: SessionId };

/** A workspace's droid, as the sidebar has it. Question cards and Draw on Roam show it by this name. */
export const Droid = plugin("j10t.your-move").component<DroidProps>("droid");
