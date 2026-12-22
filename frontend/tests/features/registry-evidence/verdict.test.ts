import { describe, expect, it } from "vitest";
import { describeEvidenceVerdict } from "@/components/research/registry-evidence/verdict";
import { lookupRegistryEvidence } from "@/server/research/registry-evidence";
import { ASSET_KEY, VECTOR_SHA256, readerOf, snapshot } from "./fixtures";

const request = { network: "stellar-testnet", assetKey: ASSET_KEY };
const linked = () => lookupRegistryEvidence(request, { reader: readerOf(snapshot()) });

describe("evidence verdict", () => {
  it("is verified only for an exact match", async () => {
    const verdict = describeEvidenceVerdict(await linked(), {
      status: "match",
      computedDigest: VECTOR_SHA256,
      onchainDigest: VECTOR_SHA256,
      canonicalBytes: 930,
    });
    expect(verdict).toMatchObject({ kind: "match", tone: "success" });
    expect(verdict.label).toMatch(/match/i);
  });

  it("is a danger state with text for a mismatch", async () => {
    const verdict = describeEvidenceVerdict(await linked(), {
      status: "mismatch",
      computedDigest: "11".repeat(32),
      onchainDigest: VECTOR_SHA256,
      canonicalBytes: 930,
    });
    expect(verdict).toMatchObject({ kind: "mismatch", tone: "danger" });
    expect(verdict.label).toMatch(/mismatch/i);
  });

  it("shows the digest without a verdict when no bundle was supplied", async () => {
    expect(describeEvidenceVerdict(await linked(), null)).toMatchObject({ kind: "digest_only", tone: "neutral" });
  });

  it("never reports success for legacy, missing or unavailable records", async () => {
    const computed = { status: "no_onchain_digest", computedDigest: VECTOR_SHA256 } as const;
    const legacy = await lookupRegistryEvidence(request, { reader: readerOf(snapshot({ evidence: null })) });
    const missing = await lookupRegistryEvidence(request, { reader: readerOf(snapshot({ record: null, evidence: null })) });
    const down = await lookupRegistryEvidence(request, { reader: readerOf(new Error("down")) });
    expect(describeEvidenceVerdict(legacy, computed)).toMatchObject({ kind: "no_digest", tone: "warning" });
    expect(describeEvidenceVerdict(missing, computed)).toMatchObject({ kind: "not_published", tone: "neutral" });
    expect(describeEvidenceVerdict(down, computed)).toMatchObject({ kind: "unavailable", tone: "warning" });
  });

  it("explains invalid bundles and bundles for another asset", async () => {
    expect(
      describeEvidenceVerdict(await linked(), { status: "invalid_bundle", code: "invalid_json", reason: "Evidence bundle is not valid JSON." }),
    ).toMatchObject({ kind: "invalid_bundle", tone: "danger", message: "Evidence bundle is not valid JSON." });
    const other = describeEvidenceVerdict(await linked(), {
      status: "different_subject",
      computedDigest: VECTOR_SHA256,
      bundleNetwork: "stellar-pubnet",
      bundleAssetKey: "XLM",
    });
    expect(other).toMatchObject({ kind: "different_subject", tone: "danger" });
    expect(other.message).toContain("XLM on stellar-pubnet");
  });
});
