// Another plugin, which draws what Your move lends out by their names alone: the droids, and "Later" on each open question.

import { defineFacet, type RequestId, type SessionId, sessionOf, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { pageHold, plugin, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { useRoute } from "@earendil-works/pi-roam/v1/web/kit";

const yourMove = plugin("j10t.your-move");
const Droid = yourMove.component<{ readonly session: SessionId }>("droid");
const CoordinatorDroid = yourMove.component<{ readonly session: SessionId }>("coordinator-droid");
const Later = yourMove.component<{ readonly session: SessionId; readonly request: RequestId }>("later");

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

/** "Later" for the question the page is asked about, as ?later=<its chat>,<its id>. */
function LaterHere() {
	const [session, request] = new URLSearchParams(location.search).get("later")?.split(",") ?? [];
	return session === undefined || request === undefined ? null : (
		<Later request={request as RequestId} session={session as SessionId} />
	);
}

export default defineFacet((_host, self) => {
	pageHold(self, ChatsHere);
	pageHold(self, LaterHere);
});
