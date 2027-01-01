// The page's part: the number at the top of a chat, the list beside it and as a page of its own, and the kind's words.

import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { type RouteShape, TaskAltIcon, thingPage } from "@earendil-works/pi-roam/v1/web";
import { SessionParts, sidePart } from "@earendil-works/pi-roam/v1/web/transcript";
import { YourMoveChip, YourMoveTabName } from "./chip.tsx";
import { YourMoveKind, YourMoveView } from "./contract.ts";
import { YourMovePane } from "./contract.web.ts";
import { YourMoveList, YourMovePage } from "./list.tsx";
import { messages } from "./messages.ts";

/** The list has nothing of its own in the address. */
const LIST_ROUTE: RouteShape<"list"> = {
	parse: (segments) => (segments.length === 0 ? { value: "list", inner: [] } : undefined),
	format: () => [],
};

export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	thingPage(self, YourMoveKind, {
		title: messages.message("title"),
		icon: TaskAltIcon,
		hiddenLine: messages.message("hiddenLine"),
		configuration: true,
		views: [{ id: YourMoveView, title: messages.message("title"), area: "main", component: YourMovePage, read: [] }],
	});
	self.contribute(SessionParts, [
		sidePart({
			token: YourMovePane,
			title: messages.message("title"),
			icon: TaskAltIcon,
			component: YourMoveList,
			// Opened from the chip: the "+" menu is in every chat, also where there is no Your move.
			opens: "open",
			tabName: YourMoveTabName,
			commands: YourMoveChip,
			route: LIST_ROUTE,
		}),
	]);
});
