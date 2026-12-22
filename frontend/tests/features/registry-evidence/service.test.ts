import { describe, expect, it } from "vitest";
import { RegistryEvidenceError, lookupRegistryEvidence } from "@/server/research/registry-evidence";
import { ASSET_KEY, PUBLISHER, REPORT_HASH, VECTOR_SHA256, hexBytes, readerOf, snapshot } from "./fixtures";

const request = { network: "stellar-testnet", assetKey: ASSET_KEY };

describe("registry evidence lookup", () => {
  it("returns the on-chain digest as JSON-safe values", async () => {
    const report = await lookupRegistryEvidence(request, { reader: readerOf(snapshot()) });
    expect(report.state).toBe("linked");
    expect(report.evidence).toEqual({ digest: VECTOR_SHA256, reportHash: REPORT_HASH, publisher: PUBLISHER, version: 3, ledger: 1234 });
    expect(report.record).toMatchObject({ version: 3, reportHash: REPORT_HASH, score: 18, verdict: "low", updatedAt: 1_700_000_000 });
    expect(() => JSON.stringify(report)).not.toThrow();
  });

  it("reports no_digest for a record published without evidence", async () => {
    const report = await lookupRegistryEvidence(request, { reader: readerOf(snapshot({ evidence: null })) });
    expect(report.state).toBe("no_digest");
    expect(report.evidence).toBeNull();
    expect(report.record?.version).toBe(3);
    expect(report.notice).toMatch(/without an evidence digest/);
  });

  it("reports no_digest for a registry that predates evidence digests", async () => {
    const report = await lookupRegistryEvidence(request, { reader: readerOf(snapshot({ registryVersion: 1, evidence: null })) });
    expect(report).toMatchObject({ state: "no_digest", registrySupportsEvidence: false });
    expect(report.notice).toMatch(/predates evidence digests/);
  });

  it("ignores a link that belongs to another record version", async () => {
    const stale = snapshot();
    stale.evidence = { ...stale.evidence, version: 2 };
    expect((await lookupRegistryEvidence(request, { reader: readerOf(stale) })).state).toBe("no_digest");
  });

  it("ignores zero or malformed digests", async () => {
    for (const digest of [new Uint8Array(32), hexBytes("abcd"), "nope"]) {
      const broken = snapshot();
      broken.evidence = { ...broken.evidence, evidence_digest: digest };
      expect((await lookupRegistryEvidence(request, { reader: readerOf(broken) })).state).toBe("no_digest");
    }
  });

  it("reports not_published when the registry has no record", async () => {
    const report = await lookupRegistryEvidence(request, { reader: readerOf(snapshot({ record: null, evidence: null })) });
    expect(report).toMatchObject({ state: "not_published", record: null, evidence: null });
  });

  it("reports unavailable, not absence, when the registry cannot be read", async () => {
    const report = await lookupRegistryEvidence(request, { reader: readerOf(new Error("rpc down")) });
    expect(report).toMatchObject({ state: "unavailable", evidence: null, contractId: null });
    expect(report.notice).not.toMatch(/rpc down/);
  });

  it("rejects invalid requests", async () => {
    await expect(lookupRegistryEvidence({ network: "ethereum", assetKey: "x" }, { reader: readerOf(snapshot()) })).rejects.toBeInstanceOf(RegistryEvidenceError);
    await expect(lookupRegistryEvidence({ network: "stellar-testnet", assetKey: "" }, { reader: readerOf(snapshot()) })).rejects.toBeInstanceOf(RegistryEvidenceError);
  });
});
