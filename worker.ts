// What agents get: where Your move is added, how to ask a person; anywhere, the tool that adds it to a place.

import { defineFacet, obj, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { chord } from "@earendil-works/pi-roam/v1/worker";
import {
	answered,
	defineTool,
	MAKER_NOTE,
	makeAsAgents,
	type SessionObjects,
	thingHarness,
	thingTools,
	WORKSPACE_FROM,
} from "@earendil-works/pi-roam/v1/worker/harness";
import { YourMoveId, YourMoveKind } from "./contract.ts";
import { HOW_TO_ASK } from "./prompt.ts";

export default defineFacet((_host, self) => {
	thingTools(self, YourMoveKind, {
		description: "Your move: add to a place the list, beside its chats, of what needs the person.",
		tools: ({ here }) => [makeTool(here)],
	});
	thingHarness(self, YourMoveKind, (added) =>
		added.length === 0 ? {} : { prompt: [{ key: "your-move", render: () => HOW_TO_ASK }] },
	);
});

function makeTool(here: SessionObjects["here"]) {
	return defineTool({
		name: "make",
		description:
			`Adds Your move to a place (${WORKSPACE_FROM}; needs Admin there), for every chat at and below it. One per ` +
			`place. Only when the person asked for it. Answers \`{ list }\`. ${MAKER_NOTE}`,
		parameters: obj({ workspace: WorkspaceId }),
		structuredOutputSchema: obj({ list: YourMoveId }),
		scope: "main",
		execute: async ({ workspace }, _api, context) => {
			const made = { name: "Your move", input: {} };
			return answered({
				list: await chord((ctx) => makeAsAgents(here, workspace, YourMoveKind, made, ctx), context),
			});
		},
	});
}
