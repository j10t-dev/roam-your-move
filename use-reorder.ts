// Moving a row by hand: dragged with the mouse, or held a moment and dragged with a finger. The others make room meanwhile.

import { type PointerEvent, useEffect, useRef, useState } from "react";

/** A row on its way: from where, to where it would go now, and how far it is from its own place. */
export type Dragged = { readonly from: number; readonly to: number; readonly by: number; readonly height: number };

/** How far the mouse goes before it is a drag and no press. */
const STIRS = 6;
/** How long a finger rests on a row before it takes it along; until then it scrolls. */
const HOLD_MS = 350;
/** What is pressed or typed in, in an opened row. */
const OWN = "[data-your-move-details], [data-your-move-edit]";

/** See the file's head. The rows are the children of the element `rows` is given to. */
export function useReorder(onMove: (from: number, to: number) => void) {
	const [dragged, setDragged] = useState<Dragged>();
	const stop = useRef<() => void>(undefined);
	const isDragging = useRef(false);
	const rows = useRef<HTMLDivElement>(null);
	useEffect(() => () => stop.current?.(), []);
	useEffect(() => {
		const list = rows.current;
		// A browser asks as a finger touches down whether anything may keep it from scrolling: later is too late.
		const keep = (event: Event) => {
			if (isDragging.current && event.cancelable) event.preventDefault();
		};
		list?.addEventListener("touchmove", keep, { passive: false });
		list?.addEventListener("contextmenu", keep);
		return () => {
			list?.removeEventListener("touchmove", keep);
			list?.removeEventListener("contextmenu", keep);
		};
	}, []);

	const take = (from: number) => (event: PointerEvent<HTMLElement>) => {
		if (event.button !== 0 || (event.target as Element).closest(OWN) !== null) return;
		const row = event.currentTarget;
		const boxes = [...(rows.current?.children ?? [])].map((one) => one.getBoundingClientRect());
		const own = boxes[from];
		if (own === undefined) return;
		const scroller = row.closest<HTMLElement>("[data-your-move]");
		const began = { y: event.clientY, scrolled: scroller?.scrollTop ?? 0 };
		const isTouch = event.pointerType === "touch";
		let now: Dragged | undefined;
		const to = (y: number) => {
			const by = y - began.y + ((scroller?.scrollTop ?? 0) - began.scrolled);
			const middle = own.top + own.height / 2 + by;
			const passed = boxes.filter((box, at) => at !== from && box.top + box.height / 2 < middle).length;
			now = { from, to: passed, by, height: own.height };
			isDragging.current = true;
			setDragged(now);
		};
		const hold = isTouch ? setTimeout(() => to(began.y), HOLD_MS) : undefined;
		const move = (y: number) => {
			if (now === undefined && Math.abs(y - began.y) < STIRS) return;
			// A finger that moves before it has rested scrolls the list.
			if (now === undefined && isTouch) return end();
			to(y);
			const view = scroller?.getBoundingClientRect();
			if (view === undefined) return;
			if (y < view.top + own.height) scroller?.scrollBy({ top: -8 });
			else if (y > view.bottom - own.height) scroller?.scrollBy({ top: 8 });
		};
		const byPointer = ({ clientY, pointerId }: globalThis.PointerEvent) =>
			pointerId === event.pointerId && move(clientY);
		const byFinger = ({ touches: [finger] }: TouchEvent) => finger !== undefined && move(finger.clientY);
		const end = () => {
			clearTimeout(hold);
			window.removeEventListener("pointermove", byPointer);
			window.removeEventListener("pointerup", drop);
			row.removeEventListener("touchmove", byFinger);
			row.removeEventListener("touchend", drop);
			row.removeEventListener("touchcancel", end);
			isDragging.current = false;
			stop.current = undefined;
			setDragged(undefined);
		};
		const drop = () => {
			const last = now;
			end();
			if (last === undefined) return;
			// The press that ends a drag opens nothing.
			const quiet = (click: Event) => {
				click.preventDefault();
				click.stopPropagation();
			};
			window.addEventListener("click", quiet, { capture: true, once: true });
			setTimeout(() => window.removeEventListener("click", quiet, { capture: true }), 0);
			if (last.from !== last.to) onMove(last.from, last.to);
		};
		stop.current?.();
		stop.current = end;
		// A slow browser may cancel a finger's pointer as if it scrolled; its touches still come.
		if (isTouch) {
			row.addEventListener("touchmove", byFinger);
			row.addEventListener("touchend", drop);
			row.addEventListener("touchcancel", end);
		} else {
			window.addEventListener("pointermove", byPointer);
			window.addEventListener("pointerup", drop);
		}
	};
	return { dragged, take, rows };
}

/** Where the row at `at` stands while `dragged` is on its way, and how far it is moved there. */
export function placeWhile(dragged: Dragged | undefined, at: number): { readonly place: number; readonly by: number } {
	if (dragged === undefined) return { place: at, by: 0 };
	const { from, to, by, height } = dragged;
	if (at === from) return { place: to, by };
	if (at > from && at <= to) return { place: at - 1, by: -height };
	if (at < from && at >= to) return { place: at + 1, by: height };
	return { place: at, by: 0 };
}
