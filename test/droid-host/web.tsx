// Another plugin, which draws Your move's two droids by their names alone: for each chat beside the open one.

import { defineFacet, type SessionId, sessionOf, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { pageHold, plugin, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { useRoute } from "@earendil-works/pi-roam/v1/web/kit";

const yourMove = plugin("j10t.your-move");
const Droid = yourMove.component<{ readonly session: SessionId }>("droid");
const CoordinatorDroid = yourMove.component<{ readonly session: SessionId }>("coordinator-droid");

const INFO = ["info"] as const;
const CHILDREN = ["children"] as const;

function ChatsHere() {
	const route = useRoute();
	const open = useWorkspace(route.kind === "target" ? route.target.workspace : undefined, INFO);
	const place = open.kind === "ready" ? open.held.data.info.parent : null;
	return place === null ? null : <Chats place={place} />;
}

function Chats({ place }: { readonly place: WorkspaceId }) {
	const here = useWorkspace(place, CHILDREN);
	const rows = here.kind === "ready" ? here.held.data.children.rows : [];
	return rows.map(({ workspace }) => (
		<div data-droids={workspace} key={workspace}>
			<span data-any="">
				<Droid session={sessionOf(workspace)} />
			</span>
			<span data-main="">
				<CoordinatorDroid session={sessionOf(workspace)} />
			</span>
		</div>
	));
}

export default defineFacet((_host, self) => {
	pageHold(self, ChatsHere);
});
