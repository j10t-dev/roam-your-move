// A chat's creature in the list: the same picture as in the sidebar.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { CREATURE_SIZE, creatureUrl, type Pose } from "./creature.ts";
import styles from "./list.module.css";

/** Decorative: the words beside it say the same. */
export function CreaturePicture({ session, pose }: { readonly session: SessionId; readonly pose: Pose }) {
	return (
		<picture className={styles.creature} data-pose={pose}>
			<source media="(prefers-reduced-motion: no-preference)" srcSet={creatureUrl(session, pose, true)} />
			<img alt="" src={creatureUrl(session, pose, false)} {...CREATURE_SIZE} />
		</picture>
	);
}
