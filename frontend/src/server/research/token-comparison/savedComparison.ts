/**
 * Saving a comparison as a saved report, and reading it back.
 *
 * A saved comparison is a variant of the existing saved report (the risk
 * snapshot). It uses the same storage record and table, the same
 * `snapshot_<uuid>` id and `/snapshots/<id>` permalink, the same bounded
 * expiry, and the same revocation token — so there is one permission model,
 * not two: whoever has the link can read it until it expires or is revoked,
 * and only the holder of the revocation token can revoke it.
 *
 * What is stored is the comparison that was shown, with its window. Opening
 * the permalink reads that stored document; it never re-runs a provider.
 *
 * Two things are enforced on the way in:
 *
 * - The derived parts (rows, differences, data ages, the window statement) are
 *   rebuilt on the server from the stored evidence and the stored window. A
 *   client cannot store a difference its own evidence does not support.
 * - The document passes the same privacy guard as a risk snapshot.
 */
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { canonicalizeJson } from "@/server/snapshots/canonical";
import { hashRevocationToken } from "@/server/snapshots/integrity";
import { assertPrivacySafeSnapshot } from "@/server/snapshots/redaction";
import { SUPPORTED_RISK_SNAPSHOT_VERSIONS, type PublicRiskSnapshot, type RiskSnapshotRecord } from "@/server/snapshots/schema";
import { boundedTtl, getSnapshotStorageAdapter, readRiskSnapshot, type SnapshotReadResult } from "@/server/snapshots/store";
import type { IStorageAdapter } from "@/server/storage/adapters/types";
import { TOKEN_COMPARISON_LIMITS } from "./limits";
import { buildComparisonReport } from "./report";
import { comparisonSourceSchema, tokenComparisonReportSchema, type ComparisonSource, type TokenComparisonReport } from "./schema";
import { isConsistentWindow } from "./window";

/** Storage `schema_version` of a saved comparison. Deliberately not a risk-snapshot version. */
export const SAVED_COMPARISON_SCHEMA_VERSION = "token-comparison/1" as const;
export const SAVED_COMPARISON_KIND = "token_comparison" as const;

export const savedComparisonDocumentSchema = z
  .object({
    schemaVersion: z.literal(SAVED_COMPARISON_SCHEMA_VERSION),
    kind: z.literal(SAVED_COMPARISON_KIND),
    comparison: tokenComparisonReportSchema,
    expiresAt: z.string().datetime({ offset: true }),
    product: z.object({ name: z.literal("Golden Raccoon"), version: z.string().trim().min(1).max(80) }).strict(),
    notices: z
      .object({
        informationOnly: z.literal(true),
        providerCorrectnessNotProven: z.literal(true),
        /** The permalink shows this stored document. It is not re-run when opened. */
        storedComparison: z.literal(true),
      })
      .strict(),
  })
  .strict();

export type SavedComparisonDocument = z.infer<typeof savedComparisonDocumentSchema>;

export type PublicSavedComparison = {
  id: string;
  kind: typeof SAVED_COMPARISON_KIND;
  schemaVersion: string;
  canonicalHash: string;
  createdAt: string;
  expiresAt: string;
  revokedAt?: string;
  document: SavedComparisonDocument;
};

export type SavedComparisonFailure = {
  ok: false;
  code: "not_found" | "unknown_version" | "expired" | "revoked" | "tampered" | "identity_collision";
  detail: string;
};

export type SavedComparisonReadResult = { ok: true; snapshot: PublicSavedComparison } | SavedComparisonFailure;

export class SavedComparisonInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SavedComparisonInputError";
  }
}

export function hashSavedComparison(document: SavedComparisonDocument): string {
  return `sha256:${createHash("sha256").update(canonicalizeJson(document), "utf8").digest("hex")}`;
}

/** Storage identity of a saved comparison: the ordered pair of compared assets. */
export function savedComparisonIdentity(comparison: TokenComparisonReport): string {
  const key = (side: "left" | "right") => comparison.sides[side].asset?.identityKey ?? `unresolved:${comparison.sides[side].input.query}`;

  return `${SAVED_COMPARISON_KIND}:${key("left")}||${key("right")}`;
}

function equalText(left: string, right: string): boolean {
  const leftBytes = Buffer.from(left);
  const rightBytes = Buffer.from(right);

  return leftBytes.length === rightBytes.length && timingSafeEqual(leftBytes, rightBytes);
}

/**
 * Reduces whatever the caller sent to the comparison's source, then rebuilds
 * the report from it. Derived fields in the input are ignored, not trusted.
 */
export function rebuildComparisonForSaving(input: unknown): TokenComparisonReport {
  if (!input || typeof input !== "object") {
    throw new SavedComparisonInputError("A comparison is required.");
  }

  const candidate = input as Record<string, unknown>;
  const parsed = comparisonSourceSchema.safeParse({
    window: candidate.window,
    selectedWorkbenches: candidate.selectedWorkbenches,
    sides: candidate.sides,
    generatedAt: candidate.generatedAt,
  });

  if (!parsed.success) {
    const issue = parsed.error.issues[0];

    throw new SavedComparisonInputError(
      `The comparison could not be read${issue ? ` (${issue.path.map(String).join(".")}: ${issue.message})` : ""}.`,
    );
  }

  const source: ComparisonSource = parsed.data;

  if (!isConsistentWindow(source.window)) {
    throw new SavedComparisonInputError("The comparison's data window is not internally consistent.");
  }

  if (source.sides.left.side !== "left" || source.sides.right.side !== "right") {
    throw new SavedComparisonInputError("The comparison's sides are mislabelled.");
  }

  const generated = Date.parse(source.generatedAt);

  if (generated < Date.parse(source.window.asOf)) {
    throw new SavedComparisonInputError("A comparison cannot have finished before its window was fixed.");
  }

  return buildComparisonReport(source);
}

export async function createComparisonSnapshot(
  input: unknown,
  options: { ttlSeconds?: number; productVersion?: string; now?: number } = {},
  adapter?: IStorageAdapter,
) {
  const comparison = rebuildComparisonForSaving(input);
  const now = options.now ?? Date.now();
  const createdAt = new Date(now).toISOString();
  const expiresAt = new Date(now + boundedTtl(options.ttlSeconds) * 1_000).toISOString();
  const document = savedComparisonDocumentSchema.parse({
    schemaVersion: SAVED_COMPARISON_SCHEMA_VERSION,
    kind: SAVED_COMPARISON_KIND,
    comparison,
    expiresAt,
    product: {
      name: "Golden Raccoon",
      version: (options.productVersion ?? process.env.NEXT_PUBLIC_APP_VERSION ?? "0.1.0").trim() || "unknown",
    },
    notices: { informationOnly: true, providerCorrectnessNotProven: true, storedComparison: true },
  });

  try {
    assertPrivacySafeSnapshot(document);
  } catch (error) {
    throw new SavedComparisonInputError(error instanceof Error ? error.message : "The comparison is not safe to share.");
  }

  if (Buffer.byteLength(canonicalizeJson(document), "utf8") > TOKEN_COMPARISON_LIMITS.maxSnapshotBytes) {
    throw new SavedComparisonInputError("The comparison is too large to save.");
  }

  const revocationToken = randomBytes(32).toString("base64url");
  const record: RiskSnapshotRecord = {
    id: `snapshot_${randomUUID()}`,
    schemaVersion: SAVED_COMPARISON_SCHEMA_VERSION,
    snapshot: document,
    canonicalHash: hashSavedComparison(document),
    identityKey: savedComparisonIdentity(comparison),
    revocationTokenHash: hashRevocationToken(revocationToken),
    createdAt,
    expiresAt,
  };
  const storage = adapter ?? (await getSnapshotStorageAdapter());

  await storage.createRiskSnapshot(record);

  return {
    id: record.id,
    kind: SAVED_COMPARISON_KIND,
    hash: record.canonicalHash,
    schemaVersion: record.schemaVersion,
    createdAt,
    expiresAt,
    revocationToken,
  };
}

/**
 * Validates one storage record as a saved comparison. The order of the checks
 * mirrors `verifyRiskSnapshotRecord`, and every failure hides the document.
 */
export function verifySavedComparisonRecord(record: RiskSnapshotRecord, now: number = Date.now()): SavedComparisonReadResult {
  const documentVersion = (record.snapshot as { schemaVersion?: unknown } | null)?.schemaVersion;

  if (record.schemaVersion !== SAVED_COMPARISON_SCHEMA_VERSION || documentVersion !== SAVED_COMPARISON_SCHEMA_VERSION) {
    return { ok: false, code: "unknown_version", detail: "This saved report is not a token comparison this version can read." };
  }

  if (record.revokedAt) {
    return { ok: false, code: "revoked", detail: "This comparison was revoked by its creator." };
  }

  const expiry = Date.parse(record.expiresAt);

  if (!Number.isFinite(expiry) || expiry <= now) {
    return { ok: false, code: "expired", detail: "This comparison has expired." };
  }

  const parsed = savedComparisonDocumentSchema.safeParse(record.snapshot);

  if (!parsed.success) {
    return { ok: false, code: "tampered", detail: "Comparison content failed schema or integrity validation." };
  }

  const document = parsed.data;

  if (document.expiresAt !== record.expiresAt) {
    return { ok: false, code: "tampered", detail: "Comparison metadata does not match its signed content." };
  }

  if (!equalText(record.canonicalHash, hashSavedComparison(document))) {
    return { ok: false, code: "tampered", detail: "Comparison content no longer matches its canonical hash." };
  }

  if (!equalText(record.identityKey, savedComparisonIdentity(document.comparison))) {
    return { ok: false, code: "identity_collision", detail: "Compared asset identities do not match the storage identity." };
  }

  return {
    ok: true,
    snapshot: {
      id: record.id,
      kind: SAVED_COMPARISON_KIND,
      schemaVersion: record.schemaVersion,
      canonicalHash: record.canonicalHash,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
      revokedAt: record.revokedAt,
      document,
    },
  };
}

export async function readComparisonSnapshot(id: string, adapter?: IStorageAdapter): Promise<SavedComparisonReadResult> {
  const storage = adapter ?? (await getSnapshotStorageAdapter());
  const record = await storage.getRiskSnapshot(id);

  if (!record) return { ok: false, code: "not_found", detail: "Saved comparison was not found." };

  return verifySavedComparisonRecord(record);
}

/**
 * Reads whatever a saved-report permalink points at.
 *
 * A risk snapshot is read exactly as before. Only when the risk reader rejects
 * the record as an unknown version — which is what it does with a saved
 * comparison — is the record read as a comparison, through the comparison's
 * own integrity checks. If it is not a comparison either, the original
 * risk-snapshot failure is returned unchanged, so nothing about an existing
 * snapshot's behaviour depends on this feature.
 */
export async function readSavedReport(
  id: string,
  adapter?: IStorageAdapter,
): Promise<SnapshotReadResult | SavedComparisonReadResult> {
  const risk = await readRiskSnapshot(id, adapter);

  if (risk.ok || risk.code !== "unknown_version") return risk;

  const comparison = await readComparisonSnapshot(id, adapter);

  if (!comparison.ok && (comparison.code === "unknown_version" || comparison.code === "not_found")) return risk;

  return comparison;
}

/** Narrows a successful `readSavedReport` result to a saved comparison. */
export function isSavedComparison(
  snapshot: PublicSavedComparison | PublicRiskSnapshot,
): snapshot is PublicSavedComparison {
  return "kind" in snapshot && snapshot.kind === SAVED_COMPARISON_KIND;
}

// A saved comparison must never be readable as a risk snapshot, on any deployment.
if (SUPPORTED_RISK_SNAPSHOT_VERSIONS.has(SAVED_COMPARISON_SCHEMA_VERSION)) {
  throw new Error("Saved comparison schema version collides with a risk snapshot version.");
}
