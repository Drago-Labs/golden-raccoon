import { beforeAll, describe, expect, it } from "vitest";
import {
  SAVED_COMPARISON_SCHEMA_VERSION,
  SavedComparisonInputError,
  createComparisonSnapshot,
  isSavedComparison,
  readComparisonSnapshot,
  readSavedReport,
  rebuildComparisonForSaving,
} from "@/server/research/token-comparison/savedComparison";
import type { TokenComparisonReport } from "@/server/research/token-comparison/schema";
import { canonicalAssetIdentity, hashRiskSnapshot } from "@/server/snapshots/canonical";
import { hashRevocationToken } from "@/server/snapshots/integrity";
import { redactRiskReportSnapshot } from "@/server/snapshots/redaction";
import type { RiskSnapshotRecord } from "@/server/snapshots/schema";
import { readRiskSnapshot, revokeRiskSnapshot } from "@/server/snapshots/store";
import { AQUA, USDC, recordedScan, rowOf, runFixtureComparison, shiftedScan, snapshotAdapter, sourceOf } from "./fixtures";

const NOW = Date.parse("2026-12-01T12:01:00.000Z");
const FAR_FUTURE = Date.parse("2099-01-01T00:00:00.000Z");

let comparison: TokenComparisonReport;
let staleComparison: TokenComparisonReport;

beforeAll(async () => {
  comparison = await runFixtureComparison();
  staleComparison = await runFixtureComparison({ scans: { [AQUA]: () => shiftedScan(AQUA, -3_600) } });
});

/** A risk snapshot record exactly as the existing mechanism stores it. */
function legacyRiskRecord(): RiskSnapshotRecord {
  const expiresAt = "2099-01-01T00:00:00.000Z";
  const document = redactRiskReportSnapshot(recordedScan(USDC), { expiresAt, productVersion: "0.1.0" });

  return {
    id: "snapshot_11111111-1111-4111-8111-111111111111",
    schemaVersion: "1",
    snapshot: document,
    canonicalHash: hashRiskSnapshot(document),
    identityKey: canonicalAssetIdentity(document.asset),
    revocationTokenHash: hashRevocationToken("r".repeat(43)),
    createdAt: "2026-12-01T12:00:00.000Z",
    expiresAt,
  };
}

describe("saving a comparison as a saved report", () => {
  it("stores it in the saved-report record with the saved-report id shape", async () => {
    const adapter = snapshotAdapter();
    const created = await createComparisonSnapshot(comparison, { now: FAR_FUTURE - 86_400_000 }, adapter);

    expect(created.id).toMatch(/^snapshot_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(created.hash).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(created.schemaVersion).toBe(SAVED_COMPARISON_SCHEMA_VERSION);
    expect(created.revocationToken.length).toBeGreaterThanOrEqual(32);
    expect(adapter.records).toHaveLength(1);
    expect(adapter.records[0].identityKey).toContain("token_comparison:stellar|stellar-testnet|");
    // The token itself is never stored.
    expect(JSON.stringify(adapter.records[0])).not.toContain(created.revocationToken);
  });

  it("renders the stored comparison with its window through the permalink reader", async () => {
    const adapter = snapshotAdapter();
    const created = await createComparisonSnapshot(comparison, {}, adapter);
    const result = await readSavedReport(created.id, adapter);

    expect(result.ok).toBe(true);
    if (!result.ok || !isSavedComparison(result.snapshot)) throw new Error("Expected a saved comparison.");

    const stored = result.snapshot.document.comparison;

    expect(stored).toEqual(comparison);
    expect(stored.window).toEqual(comparison.window);
    expect(stored.windowStatement).toBe(comparison.windowStatement);
    expect(result.snapshot.document.notices.storedComparison).toBe(true);
    expect(result.snapshot.canonicalHash).toBe(created.hash);
  });

  it("reads back the stored snapshot, not a re-run: later provider changes do not reach it", async () => {
    const adapter = snapshotAdapter();
    const created = await createComparisonSnapshot(comparison, {}, adapter);
    // A different comparison of the same pair exists now; the permalink is unaffected.
    const rerun = await runFixtureComparison({ holders: { [AQUA]: { ledgerClosedAt: "2026-12-01T08:00:00Z" } } });
    const result = await readComparisonSnapshot(created.id, adapter);

    expect(rerun.rows).not.toEqual(comparison.rows);
    expect(result.ok && result.snapshot.document.comparison.rows).toEqual(comparison.rows);
  });

  it("keeps not-comparable rows not comparable in the stored document", async () => {
    const adapter = snapshotAdapter();
    const created = await createComparisonSnapshot(staleComparison, {}, adapter);
    const result = await readComparisonSnapshot(created.id, adapter);

    if (!result.ok) throw new Error(result.detail);

    expect(rowOf(result.snapshot.document.comparison, "risk.buy_risk")).toMatchObject({ difference: "not_comparable", delta: null });
  });

  it("rebuilds the derived rows from the stored evidence instead of trusting the caller", async () => {
    const forged = structuredClone(staleComparison);
    const row = forged.rows.find((entry) => entry.key === "risk.buy_risk")!;

    row.difference = "equal";
    row.reason = null;
    forged.windowStatement = "Trust me.";
    forged.coverage = { ...forged.coverage, state: "complete", notComparable: 0 };

    const rebuilt = rebuildComparisonForSaving(forged);

    expect(rowOf(rebuilt, "risk.buy_risk").difference).toBe("not_comparable");
    expect(rebuilt.windowStatement).toBe(staleComparison.windowStatement);
    expect(rebuilt.coverage).toEqual(staleComparison.coverage);
  });

  it("rejects a comparison whose window was altered to make stale evidence fit", async () => {
    const widened = sourceOf(staleComparison);

    widened.window.opensAt = "2026-12-01T00:00:00.000Z";

    expect(() => rebuildComparisonForSaving(widened)).toThrow(SavedComparisonInputError);
    await expect(createComparisonSnapshot(widened, {}, snapshotAdapter())).rejects.toThrow(/data window is not internally consistent/);
  });

  it("rejects input that is not a comparison, or carries fields that are not part of one", async () => {
    await expect(createComparisonSnapshot(null, {}, snapshotAdapter())).rejects.toThrow(SavedComparisonInputError);
    await expect(createComparisonSnapshot({ rows: [] }, {}, snapshotAdapter())).rejects.toThrow(SavedComparisonInputError);

    const extra = sourceOf(comparison) as unknown as { sides: { left: Record<string, unknown> } };

    extra.sides.left.walletAddress = "GSECRET";
    await expect(createComparisonSnapshot(extra, {}, snapshotAdapter())).rejects.toThrow(SavedComparisonInputError);
  });

  it("bounds the expiry like a risk snapshot", async () => {
    const adapter = snapshotAdapter();
    const created = await createComparisonSnapshot(comparison, { now: NOW, ttlSeconds: 10 * 365 * 86_400 }, adapter);

    expect(Date.parse(created.expiresAt) - NOW).toBe(30 * 86_400 * 1_000);
  });
});

describe("saved comparison permissions and integrity", () => {
  it("lets only the holder of the revocation token revoke, through the existing revoke path", async () => {
    const adapter = snapshotAdapter();
    const created = await createComparisonSnapshot(comparison, {}, adapter);

    await expect(revokeRiskSnapshot(created.id, "x".repeat(43), adapter)).resolves.toMatchObject({ ok: false, code: "invalid_token" });
    await expect(readComparisonSnapshot(created.id, adapter)).resolves.toMatchObject({ ok: true });

    await expect(revokeRiskSnapshot(created.id, created.revocationToken, adapter)).resolves.toMatchObject({ ok: true });
    await expect(readComparisonSnapshot(created.id, adapter)).resolves.toMatchObject({ ok: false, code: "revoked" });
    await expect(readSavedReport(created.id, adapter)).resolves.toMatchObject({ ok: false, code: "revoked" });
  });

  it("fails closed once expired", async () => {
    const adapter = snapshotAdapter();
    const created = await createComparisonSnapshot(comparison, { now: Date.parse("2020-01-01T00:00:00.000Z"), ttlSeconds: 300 }, adapter);

    await expect(readSavedReport(created.id, adapter)).resolves.toMatchObject({ ok: false, code: "expired" });
  });

  it("detects a stored document changed after it was hashed", async () => {
    const adapter = snapshotAdapter();
    const created = await createComparisonSnapshot(staleComparison, {}, adapter);
    const stored = adapter.records[0].snapshot as unknown as { comparison: TokenComparisonReport };

    stored.comparison.rows.find((row) => row.key === "risk.buy_risk")!.difference = "equal";

    await expect(readComparisonSnapshot(created.id, adapter)).resolves.toMatchObject({ ok: false, code: "tampered" });
  });

  it("detects a changed expiry and a changed storage identity", async () => {
    const expiryAdapter = snapshotAdapter();
    const first = await createComparisonSnapshot(comparison, {}, expiryAdapter);

    expiryAdapter.records[0].expiresAt = "2099-01-01T00:00:00.000Z";
    await expect(readComparisonSnapshot(first.id, expiryAdapter)).resolves.toMatchObject({ ok: false, code: "tampered" });

    const identityAdapter = snapshotAdapter();
    const second = await createComparisonSnapshot(comparison, {}, identityAdapter);

    identityAdapter.records[0].identityKey = "token_comparison:other||pair";
    await expect(readComparisonSnapshot(second.id, identityAdapter)).resolves.toMatchObject({ ok: false, code: "identity_collision" });
  });

  it("reports an unknown id as not found", async () => {
    await expect(readSavedReport("snapshot_00000000-0000-4000-8000-000000000000", snapshotAdapter())).resolves.toMatchObject({
      ok: false,
      code: "not_found",
    });
  });

  it("is never readable as a risk snapshot", async () => {
    const adapter = snapshotAdapter();
    const created = await createComparisonSnapshot(comparison, {}, adapter);

    await expect(readRiskSnapshot(created.id, adapter)).resolves.toMatchObject({ ok: false, code: "unknown_version" });
  });
});

describe("backward compatibility with existing saved reports", () => {
  it("still reads a risk snapshot stored before this feature, unchanged", async () => {
    const record = legacyRiskRecord();
    const adapter = snapshotAdapter([record]);
    const direct = await readRiskSnapshot(record.id, adapter);
    const viaPermalink = await readSavedReport(record.id, adapter);

    expect(direct.ok).toBe(true);
    expect(viaPermalink).toEqual(direct);
    if (!viaPermalink.ok) throw new Error(viaPermalink.detail);
    expect(isSavedComparison(viaPermalink.snapshot)).toBe(false);
    expect(viaPermalink.snapshot.document).toMatchObject({ schemaVersion: "1", asset: { symbol: "USDC" } });
  });

  it("keeps a risk snapshot's own failures: revoked, tampered and unknown versions are not reinterpreted", async () => {
    const revoked = { ...legacyRiskRecord(), revokedAt: "2026-12-01T12:00:30.000Z" };
    const tampered = legacyRiskRecord();
    const future = { ...legacyRiskRecord(), schemaVersion: "2" };

    (tampered.snapshot as { summary: string }).summary = "Edited after hashing.";

    await expect(readSavedReport(revoked.id, snapshotAdapter([revoked]))).resolves.toMatchObject({ ok: false, code: "revoked" });
    await expect(readSavedReport(tampered.id, snapshotAdapter([tampered]))).resolves.toMatchObject({ ok: false, code: "tampered" });
    await expect(readSavedReport(future.id, snapshotAdapter([future]))).resolves.toMatchObject({
      ok: false,
      code: "unknown_version",
      detail: "This snapshot uses an unsupported schema version.",
    });
    await expect(readComparisonSnapshot(future.id, snapshotAdapter([future]))).resolves.toMatchObject({ ok: false, code: "unknown_version" });
  });
});
