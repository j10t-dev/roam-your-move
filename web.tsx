// The page's part: the number at the top of a chat, the list beside it and as a page of its own, the creatures in the
// sidebar, and the kind's words.

import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import {
	Components,
	componentOf,
	pageHold,
	type RouteShape,
	TaskAltIcon,
	thingPage,
} from "@earendil-works/pi-roam/v1/web";
import { CodingRailActions, CodingRailSections } from "@earendil-works/pi-roam/v1/web/coding";
import { SessionParts, sidePart } from "@earendil-works/pi-roam/v1/web/transcript";
import { PageChip, YourMoveChip } from "./chip.tsx";
import { YourMoveKind, YourMoveView } from "./contract.ts";
import { CoordinatorDroid, Droid, Later, YourMovePane } from "./contract.web.ts";
import { MainChatDroid, WorkspaceDroid } from "./droid.tsx";
import { LaterButton } from "./later-button.tsx";
import { YourMoveList, YourMovePage } from "./list.tsx";
import { messages } from "./messages.ts";
import { yourMovePlugin } from "./plugin.ts";
import { RailSigns } from "./rail.tsx";
import { MENU_ITEMS } from "./rail-press.tsx";
import { RailTop } from "./rail-top.tsx";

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
	// The second draws nothing, so its place among the sections is of no matter.
	self.contribute(CodingRailSections, [
		{ slot: "body", part: yourMovePlugin.id("top"), order: 1, component: RailTop },
		{ slot: "body", part: yourMovePlugin.id("creatures"), order: 99, component: RailSigns },
	]);
	self.contribute(CodingRailActions, MENU_ITEMS);
	pageHold(self, PageChip);
	self.contribute(Components, [
		componentOf(Droid, WorkspaceDroid),
		componentOf(CoordinatorDroid, MainChatDroid),
		componentOf(Later, LaterButton),
	]);
	self.contribute(SessionParts, [
		sidePart({
			token: YourMovePane,
			title: messages.message("title"),
			icon: TaskAltIcon,
			component: YourMoveList,
			// Opened from the chip: the "+" menu is in every chat, also where there is no Your move.
			opens: "open",
			commands: YourMoveChip,
			route: LIST_ROUTE,
		}),
	]);
});
