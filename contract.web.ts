import { plugin } from "@earendil-works/pi-roam/v1/web";

/** The list beside a chat. open-tabs knows it by this name and its piece `list`: tell it before either is renamed. */
export const YourMovePane = plugin("j10t.your-move").sidePart<"list">("list-pane");
