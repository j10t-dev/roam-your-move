// What a piece of work shows once its row is opened: one widget of its makers, a short film or something to press. It is
// loaded only then, and says itself how high it is:
// parent.postMessage({ channel: "j10t.your-move", kind: "height", height: 320 }, "*")

import { HostedView } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useRef, useState } from "react";
import type { Shown } from "./contract.ts";
import styles from "./list.module.css";

/** Until it says how high it is, and no less or more than this whatever it says. */
const HEIGHT = { first: 320, least: 60, most: 640 } as const;

/** See the file's head. `onSized`: called once, as soon as it is as high as it says. */
export function ShownThing({
	shown: { workspace, thing },
	onSized,
}: {
	readonly shown: Shown;
	readonly onSized: () => void;
}) {
	const [piece, setPiece] = useState<readonly string[]>([]);
	const [height, setHeight] = useState<number>(HEIGHT.first);
	const [hasSaid, setHasSaid] = useState(false);
	const box = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const hear = ({ source, data }: MessageEvent) => {
			const frames = [...(box.current?.querySelectorAll("iframe") ?? [])];
			if (!frames.some((frame) => frame.contentWindow === source)) return;
			const said = heightIn(data);
			if (said === undefined) return;
			setHeight(Math.min(Math.max(said, HEIGHT.least), HEIGHT.most));
			setHasSaid(true);
		};
		window.addEventListener("message", hear);
		return () => window.removeEventListener("message", hear);
	}, []);
	useEffect(() => {
		if (hasSaid) onSized();
	}, [hasSaid, onSized]);
	return (
		<div className={styles.shown} data-your-move-shows={thing} ref={box} style={{ blockSize: height }}>
			<HostedView onPiece={setPiece} piece={piece} target={{ kind: "thing", workspace, thing }} />
		</div>
	);
}

/** The height in a widget's message; `undefined`: it is about something else. */
function heightIn(data: unknown): number | undefined {
	if (typeof data !== "object" || data === null) return undefined;
	if (!("channel" in data) || data.channel !== "j10t.your-move") return undefined;
	if (!("kind" in data) || data.kind !== "height" || !("height" in data)) return undefined;
	return typeof data.height === "number" && Number.isFinite(data.height) ? data.height : undefined;
}
