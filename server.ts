// roam-test: keeps no state (the kind holds nothing, and a mark is its person's and its session's)

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { serveMarks, thingServer } from "@earendil-works/pi-roam/v1/server";
import { SettledAsFailed, YourMoveKind } from "./contract.ts";

export default defineFacet((host) => {
	serveMarks(host, [SettledAsFailed]);
	thingServer(host, YourMoveKind, { implement: () => ({}) });
});
