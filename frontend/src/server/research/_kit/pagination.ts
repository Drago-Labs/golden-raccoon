/**
 * Shared Horizon-style cursor pagination helpers for research workbenches.
 *
 * Duplicate cursors stop the walk and are reported; they are never skipped
 * silently. An empty page or missing token means the walk is exhausted.
 */

export type CursorAdvance = {
  cursor: string | null;
  duplicate: boolean;
};

/**
 * Advance from the last record's `paging_token`, tracking seen cursors.
 * Mutates `seen` when a new cursor is accepted.
 */
export function nextCursor(
  records: readonly { paging_token?: string }[],
  seen: Set<string>,
): CursorAdvance {
  const cursor = records.at(-1)?.paging_token;
  if (!cursor) return { cursor: null, duplicate: false };
  if (seen.has(cursor)) return { cursor: null, duplicate: true };
  seen.add(cursor);
  return { cursor, duplicate: false };
}

export type PageCursorResolution = {
  cursor: string | null;
  duplicate: boolean;
  exhausted: boolean;
};

/**
 * Resolve the next page cursor from a raw paging token.
 * Mutates `seen` when a new cursor is accepted.
 */
export function resolvePageCursor(
  pagingToken: string | undefined | null,
  seen: Set<string>,
): PageCursorResolution {
  if (!pagingToken) {
    return { cursor: null, duplicate: false, exhausted: true };
  }
  if (seen.has(pagingToken)) {
    return { cursor: null, duplicate: true, exhausted: false };
  }
  seen.add(pagingToken);
  return { cursor: pagingToken, duplicate: false, exhausted: false };
}
