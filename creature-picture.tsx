// A chat at work in the list: its workspace's creature, as in the sidebar, doing what the chat does.

import { CREATURE_SIZE, childUrl, type Doing, type Looks } from "./creature.ts";
import styles from "./list.module.css";

/** Decorative: the words beside it say the same. */
export function CreaturePicture({ looks, doing }: { readonly looks: Looks; readonly doing: Doing }) {
	return (
		<picture className={styles.creature} data-pose={doing}>
			<source media="(prefers-reduced-motion: no-preference)" srcSet={childUrl(looks, doing, true)} />
			<img alt="" src={childUrl(looks, doing, false)} {...CREATURE_SIZE} />
		</picture>
	);
}
