/**
 * Published bounds for one token comparison.
 *
 * A comparison runs the risk report twice and up to two workbenches twice, so
 * every knob that could multiply provider traffic is capped here and nowhere
 * else.
 */
export const TOKEN_COMPARISON_LIMITS = {
  maxRequestBytes: 8_192,
  maxQueryLength: 260,
  maxChainLength: 40,
  /** How old an observation may be, relative to the window's as-of instant. */
  defaultMaxDataAgeSeconds: 900,
  minMaxDataAgeSeconds: 60,
  maxMaxDataAgeSeconds: 86_400,
  /** How long after the as-of instant both sides may still be collected. */
  collectionBudgetSeconds: 90,
  /** One read (a risk report or a workbench for one side) is abandoned after this. */
  readTimeoutMs: 45_000,
  /** Ledger history lookback: about one day by default, seven at most. */
  defaultLedgerLookback: 17_280,
  minLedgerLookback: 1,
  maxLedgerLookback: 120_960,
  /** Reads in flight at once. Two keeps the left and right read of a pair together. */
  maxConcurrentReads: 2,
  maxItemsPerGroup: 240,
  maxTopReasons: 20,
  ledgerClockTimeoutMs: 8_000,
  /** Largest comparison accepted for saving, and largest saved document. */
  maxSnapshotBytes: 262_144,
} as const;
