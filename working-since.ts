import type { EpochMs, SessionId } from "@earendil-works/pi-roam/v1";

/**
 * When each thread's present job began, as this page saw it. Roam's list says only when a thread was last written to, and
 * the answer to a question doesn't count as that: a thread answered hours later would look stuck at once.
 */
export class WorkingSince {
	/** By thread: when it was seen to begin; `undefined`: seen at rest. */
	readonly #began = new Map<SessionId, EpochMs | undefined>();

	/** Notes a thread as it is at `now`, and answers since when it is at its job: its last message where nobody saw it begin. */
	seen(
		{
			session,
			working,
			touchedAt,
		}: { readonly session: SessionId; readonly working: boolean; readonly touchedAt: EpochMs },
		now: EpochMs,
	): EpochMs {
		if (!working) {
			this.#began.set(session, undefined);
			return touchedAt;
		}
		const began = this.#began.has(session) ? (this.#began.get(session) ?? now) : touchedAt;
		this.#began.set(session, began);
		return began;
	}
}
