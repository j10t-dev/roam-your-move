// A thread's little character: who it is by shape and colour, how it stands by its pose. Our own drawing. What moves and
// for how long is in the style sheet; the pose alone says the state.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import type { ReactNode } from "react";
import styles from "./fella.module.css";

/** How a character stands. `long`: at one job for a long time; `asleep`: nobody is at the work. */
export type Pose = "asks" | "failed" | "long" | "working" | "finished" | "asleep";

const BODIES = [
	"M12 34C12 17 20 9 32 9s20 8 20 25-7 22-20 22-20-5-20-22Z",
	"M9 38C9 24 18 18 32 18s23 6 23 20-9 18-23 18S9 51 9 38Z",
	"M14 22c0-8 5-11 18-11s18 3 18 11v22c0 9-5 12-18 12s-18-3-18-12Z",
	"M32 7c5 9 20 18 20 32 0 12-8 17-20 17s-20-5-20-17C12 25 27 16 32 7Z",
	"M13 30c-5-9 5-17 12-13 3-8 16-8 18 0 9-2 14 8 9 15 5 9 0 24-20 24S8 41 13 30Z",
	"M17 13c6 5 24 5 30 0 7 8 8 20 6 31-2 9-9 12-21 12s-19-3-21-12c-2-11-1-23 6-31Z",
] as const;
const HUES = [25, 55, 110, 150, 185, 215, 250, 285, 320, 350] as const;

/** The shape and colour of `session`'s character: the same wherever and whenever it is drawn. */
export function lookOf(session: SessionId): { readonly body: string; readonly hue: number } {
	// The id's last digits are random, its first ones the time it was made.
	const random = Number.parseInt(session.slice(-6), 16);
	return {
		body: BODIES[random % BODIES.length]!,
		hue: HUES[Math.floor(random / BODIES.length) % HUES.length]!,
	};
}

/** The character of `session`, standing as `pose` says. Decorative: the words beside it say the same. */
export function Fella({ session, pose }: { readonly session: SessionId; readonly pose: Pose }) {
	const { body, hue } = lookOf(session);
	return (
		<svg
			aria-hidden="true"
			className={styles.fella}
			data-pose={pose}
			style={{ "--fella-hue": hue } as React.CSSProperties}
			viewBox="0 0 64 64"
		>
			<g className={styles.whole}>
				<path className={styles.limb} d="M23 54v6M41 54v6" />
				<path className={styles.body} d={body} />
				{FACES[pose]}
			</g>
		</svg>
	);
}

const OPEN_EYE = { r: 6, className: styles.white } as const;
const PUPIL = { r: 3, className: styles.ink } as const;

/** Both eyes open, looking ahead or, by `down`, at the work below. */
function Eyes({ down = 0 }: { readonly down?: number }) {
	return (
		<>
			<circle cx="24" cy="32" {...OPEN_EYE} />
			<circle cx="40" cy="32" {...OPEN_EYE} />
			<circle cx="24" cy={32 + down} {...PUPIL} />
			<circle cx="40" cy={32 + down} {...PUPIL} />
		</>
	);
}

const FACES: Readonly<Record<Pose, ReactNode>> = {
	asks: (
		<>
			<Eyes />
			<circle className={styles.ink} cx="32" cy="43" r="3" />
			<g className={styles.arm}>
				<path className={styles.limb} d="M49 38L59 20" />
				<circle className={styles.call} cx="55" cy="9" r="8.5" />
				<path className={styles.line} d="M55 4.5v5.5M55 13v.2" />
			</g>
		</>
	),
	failed: <path className={styles.line} d="M21 29l6 6m0-6l-6 6M37 29l6 6m0-6l-6 6M26 46q6-5 12 0" />,
	long: (
		<>
			<circle cx="24" cy="32" {...OPEN_EYE} />
			<circle cx="24" cy="32" {...PUPIL} />
			<path className={styles.line} d="M35 33h10M27 45h10" />
		</>
	),
	working: (
		<>
			<Eyes down={3} />
			<path className={styles.work} d="M15 52h34l4 7H11Z" />
		</>
	),
	asleep: <path className={styles.line} d="M20 33q4 4 8 0M36 33q4 4 8 0" />,
	finished: (
		<>
			<Eyes />
			<path className={styles.line} d="M24 42q5 5 10 0" />
			<rect className={styles.parcel} height="15" rx="2.5" width="19" x="37" y="43" />
			<path className={styles.string} d="M46.5 43v15M37 49h19" />
		</>
	),
};
