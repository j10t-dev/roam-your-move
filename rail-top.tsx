// The list's one entry in Roam's sidebar: at its top, above all workspaces. The lists' own rows inside them go.

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { TaskAltIcon, useLinks, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { countEvery, EveryPart } from "./every-part.tsx";
import styles from "./list.module.css";
import { messages } from "./messages.ts";
import { Rules } from "./rail.tsx";
import { hiddenRules } from "./rail-rules.ts";

/** See the file's head. `root`: where the sidebar begins. */
export function RailTop({ root }: { readonly root: WorkspaceId }) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const route = useRoute();
	return (
		<EveryPart root={root}>
			{(every) => {
				const first = every.kind === "ready" ? every.parts[0] : undefined;
				if (every.kind !== "ready" || first === undefined) return null;
				const count = countEvery(every);
				const { target } = route.kind === "target" ? route : {};
				const isOpen = target?.kind === "thing" && every.parts.some(({ at }) => at.list === target.thing);
				return (
					<>
						<a
							aria-current={isOpen ? "page" : undefined}
							className={styles.top}
							data-your-move-top={count}
							href={links.href({ kind: "thing", workspace: first.at.place, thing: first.at.list })}
						>
							<TaskAltIcon />
							<span>{t("title")}</span>
							{count === 0 || typeof count === "string" ? null : (
								<b>
									<span aria-hidden="true">! </span>
									{count}
								</b>
							)}
						</a>
						{every.parts.map(({ at }) => (
							<Rules key={at.list} rules={hiddenRules(at.list)} />
						))}
					</>
				);
			}}
		</EveryPart>
	);
}
