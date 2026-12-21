import { strict as assert } from "node:assert";
import { createTokenEvidenceBundle, hashTokenEvidence, parseTokenEvidence } from "../src/lib/tokenEvidenceBundle";
import type { TokenScanResult } from "../src/server/types";

async function main() {
  const scan = {
    symbol: "XLM", tokenAddress: "GABC", chain: "stellar", overallRiskScore: 42,
    opportunityScore: 7, verdict: "watch", summary: "Review", reasons: ["source stale"],
    riskBreakdown: [], sources: [], scannedAt: "2026-12-21T00:00:00Z",
  } as TokenScanResult;
  const workbench = {
    format: "gr-workbench-evidence/v1" as const,
    workbench: "liquidity-depth",
    capturedAt: "2026-12-21T00:00:00Z",
    input: { tokenAddress: "GABC", network: "stellar" },
    result: { venue: "Stellar DEX", sourceUrl: "https://example.net/depth", visibleDepth: "10" },
  };
  const bundle = createTokenEvidenceBundle(scan, workbench.capturedAt, [workbench]);
  const hash = await hashTokenEvidence(bundle);
  const imported = await parseTokenEvidence(JSON.parse(JSON.stringify({ bundle, hash })));
  assert.equal(imported.bundle.scan.summary, "Review");
  assert.deepEqual(imported.bundle.workbenches, [workbench]);
  await assert.rejects(parseTokenEvidence({ bundle: { ...bundle, scan: { ...bundle.scan, summary: "changed" } }, hash }), /hash mismatch/);
  await assert.rejects(parseTokenEvidence({ bundle: { ...bundle, schemaVersion: 2 }, hash }), /Unsupported/);
  console.log("Evidence round trip, schema version and tamper detection passed");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
