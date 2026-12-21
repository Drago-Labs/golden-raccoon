/**
 * Shared Soroban RPC `getEvents` cursor helpers for research workbenches.
 *
 * Duplicate cursors stop the walk and are reported; they are never skipped
 * silently. An empty page or missing cursor means the walk is exhausted.
 */

export type EventCursorAdvance = {
  cursor: string | null;
  duplicate: boolean;
};

/**
 * Advance from the last event's `id`, tracking seen cursors.
 * Mutates `seen` when a new cursor is accepted.
 */
export function nextEventCursor(
  events: readonly { id?: string }[],
  seen: Set<string>,
): EventCursorAdvance {
  const cursor = events.at(-1)?.id;
  if (!cursor) return { cursor: null, duplicate: false };
  if (seen.has(cursor)) return { cursor: null, duplicate: true };
  seen.add(cursor);
  return { cursor, duplicate: false };
}

export type EventPageCursorResolution = {
  cursor: string | null;
  duplicate: boolean;
  exhausted: boolean;
};

/**
 * Resolve the next page cursor from a raw Soroban RPC event cursor / event id.
 * Mutates `seen` when a new cursor is accepted.
 */
export function resolveEventCursor(
  eventCursor: string | undefined | null,
  seen: Set<string>,
): EventPageCursorResolution {
  if (!eventCursor) {
    return { cursor: null, duplicate: false, exhausted: true };
  }
  if (seen.has(eventCursor)) {
    return { cursor: null, duplicate: true, exhausted: false };
  }
  seen.add(eventCursor);
  return { cursor: eventCursor, duplicate: false, exhausted: false };
}
