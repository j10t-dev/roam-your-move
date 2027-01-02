// The one queue over all workspaces. Pure. Roam assumes an order, by turns: the first piece of each workspace, then the
// second of each. Once the person moved something, the queue stands as they saw it then: each piece keeps its place, and new
// work comes in beside its neighbours in its own workspace.

/** A piece of work in the queue: which workspace's, and its id there. */
export type Queued = { readonly part: number; readonly id: string };

/** A piece's place, as a number between those of its neighbours. */
export type Ranks = Readonly<Record<string, number>>;

/** What of each workspace goes in the queue, in the workspace's own order, and the places the person gave. */
export type QueuePart = { readonly ids: readonly string[]; readonly ranks: Ranks };

type Ranked = Queued & { readonly rank: number };

function ranked(parts: readonly QueuePart[]): readonly Ranked[] {
	return parts
		.flatMap((one, part) => ranksIn(one, part / parts.length).map((rank, at) => ({ part, id: one.ids[at]!, rank })))
		.sort((a, b) => a.rank - b.rank || a.part - b.part);
}

/** The rank of each piece of one workspace. `turn`: when in a round that has its turn. */
function ranksIn({ ids, ranks }: QueuePart, turn: number): readonly number[] {
	if (!ids.some((id) => ranks[id] !== undefined)) return ids.map((_, round) => round + turn);
	const found: number[] = [];
	for (const [at, id] of ids.entries()) {
		const own = ranks[id];
		const before = found.at(-1);
		const after = ids
			.slice(at)
			.map((other) => ranks[other])
			.find((rank) => rank !== undefined);
		found.push(
			own ??
				(before === undefined
					? after! - 1
					: after === undefined || after < before
						? before + 1
						: (before + after) / 2),
		);
	}
	return found;
}

/** The queue of `parts`. */
export function queueOf(parts: readonly QueuePart[]): readonly Queued[] {
	return ranked(parts).map(({ part, id }) => ({ part, id }));
}

/** What moving the piece at `from` to place `to` of the queue changes. */
export type Move = {
	readonly part: number;
	readonly id: string;
	/** The places each workspace's pieces have from now on, where that changes any. */
	readonly ranks: ReadonlyMap<number, Ranks>;
	/** Where it stands in its own workspace's order then, which its agents follow; `undefined`: as before. */
	readonly beside: { readonly before: string } | { readonly after: string } | undefined;
};

/** See `Move`; `undefined`: it stays. */
export function moveIn(parts: readonly QueuePart[], from: number, to: number): Move | undefined {
	const queue = ranked(parts);
	const moved = queue[from];
	if (moved === undefined || from === to) return undefined;
	const others = queue.toSpliced(from, 1);
	const [above, below] = [others[to - 1], others[to]];
	const rank =
		above === undefined
			? (below?.rank ?? 0) - 1
			: below === undefined
				? above.rank + 1
				: (above.rank + below.rank) / 2;
	const isOwn = ({ part }: Ranked) => part === moved.part;
	const next = others.slice(to).find(isOwn);
	const last = others.slice(0, to).findLast(isOwn);
	const beside = next !== undefined ? { before: next.id } : last !== undefined ? { after: last.id } : undefined;
	const ranks = new Map<number, Ranks>();
	for (const [part, one] of parts.entries()) {
		const own = queue.filter((piece) => piece.part === part);
		const now = Object.fromEntries(own.map((piece) => [piece.id, piece === moved ? rank : piece.rank]));
		if (own.some(({ id }) => now[id] !== one.ranks[id])) ranks.set(part, now);
	}
	return { part: moved.part, id: moved.id, ranks, beside };
}

/** `parts` once `move` is made. */
export function afterMove(parts: readonly QueuePart[], { part: from, id, ranks, beside }: Move): readonly QueuePart[] {
	return parts.map((one, part) => {
		const places = ranks.get(part) ?? one.ranks;
		if (part !== from || beside === undefined) return { ...one, ranks: places };
		const rest = one.ids.filter((other) => other !== id);
		const at = "before" in beside ? rest.indexOf(beside.before) : rest.indexOf(beside.after) + 1;
		return { ids: rest.toSpliced(at, 0, id), ranks: places };
	});
}
