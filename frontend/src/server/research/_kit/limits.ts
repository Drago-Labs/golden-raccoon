/**
 * Shared limit helpers for research workbenches.
 *
 * Domain-specific bound constants stay in each workbench. Helpers here keep
 * the first N items and report how many were left out so coverage can name them.
 */

/** Keep the first `max` items and report how many were left out. */
export function clampList<T>(items: readonly T[], max: number): { kept: T[]; omitted: number } {
  if (max < 0) {
    return { kept: [], omitted: items.length };
  }

  if (items.length <= max) {
    return { kept: [...items], omitted: 0 };
  }

  return { kept: items.slice(0, max), omitted: items.length - max };
}

/** Split items into pages and stop at `maxPages`. */
export function batchKeys<T>(
  keys: readonly T[],
  pageSize: number,
  maxPages: number,
): { pages: T[][]; omitted: number } {
  const size = Math.max(1, pageSize);
  const pages: T[][] = [];
  const allowed = Math.max(0, maxPages) * size;
  const kept = keys.slice(0, allowed);

  for (let index = 0; index < kept.length; index += size) {
    pages.push(kept.slice(index, index + size));
  }

  return { pages, omitted: Math.max(0, keys.length - kept.length) };
}

/** Total items one walk will keep across every page. */
export function maxItemsFromPages(maxPages: number, pageSize: number): number {
  return Math.max(0, maxPages) * Math.max(0, pageSize);
}
