// The list's pictures: a chat at work, as its workspace's creature doing what the chat does, and a creature that waits.
// Decorative: the words beside them say the same.

import { BODY_SIZE, type ChatLooks, CREATURE_SIZE, childUrl, type Doing, type Looks, waitingUrl } from "./creature.ts";
import styles from "./list.module.css";

const MAY_MOVE = "(prefers-reduced-motion: no-preference)";

/** `chat` at work. */
export function CreaturePicture({ chat, doing }: { readonly chat: ChatLooks; readonly doing: Doing }) {
	return (
		<picture className={styles.creature} data-pose={doing}>
			<source media={MAY_MOVE} srcSet={childUrl(chat, doing, true)} />
			<img alt="" src={childUrl(chat, doing, false)} {...CREATURE_SIZE} />
		</picture>
	);
}

/** The creature of the workspace whose work waits for what stands above it. */
export function WaitingPicture({ looks }: { readonly looks: Looks }) {
	return (
		<picture className={styles.creature}>
			<source media={MAY_MOVE} srcSet={waitingUrl(looks, true)} />
			<img alt="" src={waitingUrl(looks, false)} {...BODY_SIZE} />
		</picture>
	);
}
