/**
 * Versioned contract for the side-by-side comparison of two different assets.
 *
 * This is not the snapshot comparison (`report-comparison`) and not the run
 * comparison (`run-comparison`): those describe how one subject changed between
 * two observations. Here the two sides are different assets, so the feature
 * has one rule of its own — **both sides are read against a single data
 * window**, fixed before either side is fetched, and a value that falls
 * outside that window is `not_comparable` rather than diffed.
 *
 * The schemas are strict because the same document is what a saved comparison
 * stores: anything not named here cannot reach a permalink.
 */
import { z } from "zod";
import { TOKEN_COMPARISON_LIMITS } from "./limits";

export const TOKEN_COMPARISON_SCHEMA_VERSION = "token-comparison/2026-12" as const;

export const COMPARISON_SIDES = ["left", "right"] as const;
export type ComparisonSide = (typeof COMPARISON_SIDES)[number];

/** Workbenches a comparison may run. See `workbenches.ts` for why these two. */
export const WORKBENCH_IDS = ["stellar-holders", "issuance-ledger"] as const;
export type WorkbenchId = (typeof WORKBENCH_IDS)[number];

export const EVIDENCE_GROUPS = ["risk_report", ...WORKBENCH_IDS] as const;
export type EvidenceGroup = (typeof EVIDENCE_GROUPS)[number];

export const DIFFERENCE_KINDS = ["equal", "different", "only_left", "only_right", "not_comparable"] as const;
export type DifferenceKind = (typeof DIFFERENCE_KINDS)[number];

const isoTimestamp = z.string().datetime({ offset: true });
const text = (max: number) => z.string().trim().min(1).max(max);
const ledgerSequence = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER);

// ─── Request ─────────────────────────────────────────────────────────────

export const assetInputSchema = z
  .object({
    /** Any identifier the risk report accepts: address, `CODE:ISSUER`, `XLM`, explorer or DexScreener URL. */
    query: text(TOKEN_COMPARISON_LIMITS.maxQueryLength),
    chain: text(TOKEN_COMPARISON_LIMITS.maxChainLength).optional(),
  })
  .strict();

export const tokenComparisonRequestSchema = z
  .object({
    left: assetInputSchema,
    right: assetInputSchema,
    workbenches: z.array(z.string().trim().min(1).max(60)).max(WORKBENCH_IDS.length).default([]),
    maxDataAgeSeconds: z
      .number()
      .int()
      .min(TOKEN_COMPARISON_LIMITS.minMaxDataAgeSeconds)
      .max(TOKEN_COMPARISON_LIMITS.maxMaxDataAgeSeconds)
      .default(TOKEN_COMPARISON_LIMITS.defaultMaxDataAgeSeconds),
    ledgerLookback: z
      .number()
      .int()
      .min(TOKEN_COMPARISON_LIMITS.minLedgerLookback)
      .max(TOKEN_COMPARISON_LIMITS.maxLedgerLookback)
      .default(TOKEN_COMPARISON_LIMITS.defaultLedgerLookback),
  })
  .strict();

export type AssetInput = z.infer<typeof assetInputSchema>;

export type TokenComparisonRequest = Omit<z.infer<typeof tokenComparisonRequestSchema>, "workbenches"> & {
  workbenches: WorkbenchId[];
};

// ─── Window ──────────────────────────────────────────────────────────────

export const ledgerRangeSchema = z
  .object({
    network: z.enum(["stellar-testnet", "stellar-pubnet"]),
    fromLedger: ledgerSequence,
    toLedger: ledgerSequence,
    /** Close time of `toLedger`, the ledger the range was anchored on. */
    anchorClosedAt: isoTimestamp.nullable(),
  })
  .strict();

/**
 * The one data window both sides are read against.
 *
 * Point-in-time evidence must be stamped inside `[opensAt, closesAt]`.
 * Ledger-history evidence must cover exactly `ledgerRange`. There is one
 * window per comparison; a side never gets its own.
 */
export const comparisonWindowSchema = z
  .object({
    /** Fixed once, before either side is fetched. */
    asOf: isoTimestamp,
    opensAt: isoTimestamp,
    closesAt: isoTimestamp,
    maxDataAgeSeconds: z.number().int().positive(),
    collectionBudgetSeconds: z.number().int().positive(),
    ledgerRange: ledgerRangeSchema.nullable(),
    /** Why there is no ledger range, when there is none. */
    ledgerRangeDetail: z.string().max(400).nullable(),
  })
  .strict();

export type LedgerRange = z.infer<typeof ledgerRangeSchema>;
export type ComparisonWindow = z.infer<typeof comparisonWindowSchema>;

// ─── Evidence ────────────────────────────────────────────────────────────

/**
 * A value an evidence item can carry. `amount` is an integer in base units
 * kept as a decimal string, so a supply never passes through a float.
 */
export const evidenceValueSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("number"), value: z.number().finite() }).strict(),
  z.object({ type: z.literal("amount"), value: z.string().regex(/^-?\d{1,60}$/) }).strict(),
  z.object({ type: z.literal("text"), value: z.string().max(200) }).strict(),
  z.object({ type: z.literal("flag"), value: z.boolean() }).strict(),
]);

export type EvidenceValue = z.infer<typeof evidenceValueSchema>;

export const evidenceItemSchema = z
  .object({
    /** Stable identity of the evidence item. Rows are aligned on this, never on position. */
    key: text(220),
    label: text(220),
    value: evidenceValueSchema,
    unit: z.string().max(60).nullable(),
    /** How this item relates to the window: stamped at an instant, or read over the ledger range. */
    basis: z.enum(["instant", "ledger_range"]),
    observedAt: isoTimestamp.nullable(),
    /** The ledger range the item was actually read over (`ledger_range` basis only). */
    ledgerRange: z.object({ fromLedger: ledgerSequence, toLedger: ledgerSequence }).strict().nullable(),
    /** Set when the read did not cover the whole window (truncated paging, for example). */
    coverageGap: z.string().max(300).nullable(),
  })
  .strict();

export type EvidenceItem = z.infer<typeof evidenceItemSchema>;

export const groupOutcomeSchema = z
  .object({
    group: z.enum(EVIDENCE_GROUPS),
    /**
     * `ok`: the read answered. `unavailable`: the read failed or timed out.
     * `skipped`: the read was not attempted (asset form not accepted, or no
     * shared ledger range).
     */
    status: z.enum(["ok", "unavailable", "skipped"]),
    code: z.string().max(60).nullable(),
    detail: z.string().max(400).nullable(),
    items: z.array(evidenceItemSchema).max(TOKEN_COMPARISON_LIMITS.maxItemsPerGroup),
  })
  .strict();

export type GroupOutcome = z.infer<typeof groupOutcomeSchema>;

export const comparedAssetSchema = z
  .object({
    chainFamily: z.enum(["evm", "stellar"]),
    network: text(80),
    symbol: text(32),
    name: z.string().max(160).nullable(),
    identityKind: text(40),
    canonicalId: text(180),
    /** Chain-and-network qualified identity, as saved reports build it. */
    identityKey: text(320),
  })
  .strict();

export type ComparedAsset = z.infer<typeof comparedAssetSchema>;

export const sideReportSchema = z
  .object({
    side: z.enum(COMPARISON_SIDES),
    input: z.object({ query: text(TOKEN_COMPARISON_LIMITS.maxQueryLength), chain: z.string().max(40).nullable() }).strict(),
    /** Null when the risk report could not resolve the input to an asset. */
    asset: comparedAssetSchema.nullable(),
    /** Prose reasons of this side's risk report. Shown per side, never diffed across assets. */
    topReasons: z.array(z.string().max(500)).max(TOKEN_COMPARISON_LIMITS.maxTopReasons),
    groups: z.array(groupOutcomeSchema).max(EVIDENCE_GROUPS.length),
  })
  .strict();

export type SideReport = z.infer<typeof sideReportSchema>;

// ─── Aligned table ───────────────────────────────────────────────────────

export const evidenceCellSchema = z
  .object({
    value: evidenceValueSchema,
    observedAt: isoTimestamp.nullable(),
    /** Age of this value when the comparison finished. Null when the value carries no time. */
    ageSeconds: z.number().int().nullable(),
    inWindow: z.boolean(),
    coverageGap: z.string().max(300).nullable(),
  })
  .strict();

export type EvidenceCell = z.infer<typeof evidenceCellSchema>;

export const evidenceDeltaSchema = z
  .object({
    /** Right minus left, exact for amounts. */
    absolute: z.string().max(80),
    /** Change relative to the left value, in percent. Null when the left value is zero. */
    relativePercent: z.number().finite().nullable(),
    higher: z.enum(COMPARISON_SIDES),
  })
  .strict();

export type EvidenceDelta = z.infer<typeof evidenceDeltaSchema>;

export const evidenceRowSchema = z
  .object({
    key: text(220),
    group: z.enum(EVIDENCE_GROUPS),
    label: text(220),
    unit: z.string().max(60).nullable(),
    left: evidenceCellSchema.nullable(),
    right: evidenceCellSchema.nullable(),
    difference: z.enum(DIFFERENCE_KINDS),
    delta: evidenceDeltaSchema.nullable(),
    /** Why the row is not comparable, or present on one side only. */
    reason: z.string().max(500).nullable(),
  })
  .strict();

export type EvidenceRow = z.infer<typeof evidenceRowSchema>;

export const sideDataAgeSchema = z
  .object({
    /** Evidence items of this side that carry an observation time. */
    stampedItems: z.number().int().nonnegative(),
    unstampedItems: z.number().int().nonnegative(),
    oldestObservedAt: isoTimestamp.nullable(),
    newestObservedAt: isoTimestamp.nullable(),
    oldestAgeSeconds: z.number().int().nullable(),
    newestAgeSeconds: z.number().int().nullable(),
    /** Items of this side stamped outside the window. */
    outsideWindow: z.number().int().nonnegative(),
  })
  .strict();

export type SideDataAge = z.infer<typeof sideDataAgeSchema>;

export const comparisonCoverageSchema = z
  .object({
    state: z.enum(["complete", "partial", "empty"]),
    rows: z.number().int().nonnegative(),
    equal: z.number().int().nonnegative(),
    different: z.number().int().nonnegative(),
    onlyLeft: z.number().int().nonnegative(),
    onlyRight: z.number().int().nonnegative(),
    notComparable: z.number().int().nonnegative(),
    detail: z.string().max(400),
  })
  .strict();

export type ComparisonCoverage = z.infer<typeof comparisonCoverageSchema>;

/**
 * What a comparison is made of before anything is derived from it. The
 * aligned rows, the data ages and the window statement are all pure functions
 * of this, which is what lets a saved comparison be re-derived on the server.
 */
export const comparisonSourceSchema = z
  .object({
    window: comparisonWindowSchema,
    selectedWorkbenches: z.array(z.enum(WORKBENCH_IDS)).max(WORKBENCH_IDS.length),
    sides: z.object({ left: sideReportSchema, right: sideReportSchema }).strict(),
    /** When both sides had finished. Data ages are measured at this instant. */
    generatedAt: isoTimestamp,
  })
  .strict();

export type ComparisonSource = z.infer<typeof comparisonSourceSchema>;

export const tokenComparisonReportSchema = comparisonSourceSchema
  .extend({
    schemaVersion: z.literal(TOKEN_COMPARISON_SCHEMA_VERSION),
    /** The window in words. Shown next to the differences. */
    windowStatement: z.string().min(1).max(900),
    dataAge: z.object({ left: sideDataAgeSchema, right: sideDataAgeSchema }).strict(),
    rows: z.array(evidenceRowSchema).max(TOKEN_COMPARISON_LIMITS.maxItemsPerGroup * EVIDENCE_GROUPS.length * 2),
    coverage: comparisonCoverageSchema,
    readOnly: z.literal(true),
  })
  .strict();

export type TokenComparisonReport = z.infer<typeof tokenComparisonReportSchema>;
