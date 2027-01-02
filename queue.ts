// The one queue over all workspaces. Pure. Roam assumes an order, by turns: the first piece of each workspace, then the
// second of each. Once the person moved something, the queue stands as they saw it then, and each piece keeps its place. What
// wasn't in sight, as its question was asked, comes back below what they placed, and new work goes to the end, unless its
// workspace has it before other work.

/** A piece of work in the queue: which workspace's, and its id there. */
export type Queued = { readonly part: number; readonly id: string };

/** A piece's place, as a number between those of its neighbours. */
export type Ranks = Readonly<Record<string, number>>;

/** The work of a workspace that isn't done, in its own order, and the places the person gave. */
export type QueuePart = {
	readonly ids: readonly string[];
	/** Which of `ids` don't stand in the queue now, as they are asked about, in use or put off. */
	readonly away: ReadonlySet<string>;
	readonly ranks: Ranks;
};

type Ranked = Queued & { readonly rank: number; readonly isAway: boolean };

function ranked(parts: readonly QueuePart[]): readonly Ranked[] {
	const places = parts.flatMap(({ ids, ranks }) => ids.flatMap((id) => ranks[id] ?? []));
	const end = places.length === 0 ? undefined : Math.max(...places) + 1;
	return parts
		.flatMap((one, part) =>
			ranksIn(one, { turn: part / parts.length, end }).map((rank, at) => {
				const id = one.ids[at]!;
				return { part, id, rank, isAway: one.away.has(id) };
			}),
		)
		.sort((a, b) => a.rank - b.rank || a.part - b.part);
}

/** The rank of each piece of one workspace. `turn`: when in a round that has its turn; `end`: after all that has a place; `undefined`: nothing has. */
function ranksIn(
	{ ids, away, ranks }: QueuePart,
	{ turn, end }: { turn: number; end: number | undefined },
): readonly number[] {
	let round = 0;
	return ids.map((id, at) => {
		const own = ranks[id];
		if (own !== undefined) return own;
		if (end === undefined) return turn + (away.has(id) ? round : round++);
		const next = ids
			.slice(at)
			.map((other) => ranks[other])
			.find((rank) => rank !== undefined);
		// Right before the next of its own that has a place; several keep their order there.
		return next === undefined ? end + at + turn : next - 1 / (at + 2);
	});
}

/** The queue of `parts`. */
export function queueOf(parts: readonly QueuePart[]): readonly Queued[] {
	return ranked(parts)
		.filter(({ isAway }) => !isAway)
		.map(({ part, id }) => ({ part, id }));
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
	const all = ranked(parts);
	const queue = all.filter(({ isAway }) => !isAway);
	const moved = queue[from];
	if (moved === undefined || from === to) return undefined;
	const others = queue.toSpliced(from, 1);
	const above = others.slice(0, to);
	const isOwn = ({ part }: Ranked) => part === moved.part;
	const next = others.slice(to).find(isOwn);
	const last = above.findLast(isOwn);
	const beside = next !== undefined ? { before: next.id } : last !== undefined ? { after: last.id } : undefined;
	// The person sees it as the next after those above it: what is away comes back below.
	const order = [...above, moved, ...all.filter((piece) => piece !== moved && !above.includes(piece))];
	const ranks = new Map<number, Ranks>();
	for (const [part, one] of parts.entries()) {
		const now = Object.fromEntries(order.flatMap((piece, at) => (piece.part === part ? [[piece.id, at]] : [])));
		if (one.ids.some((id) => now[id] !== one.ranks[id])) ranks.set(part, now);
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
		return { ...one, ids: rest.toSpliced(at, 0, id), ranks: places };
	});
}
