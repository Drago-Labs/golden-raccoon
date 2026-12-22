import { describe, expect, it } from "vitest";
import { verifyEvidenceBundle } from "@/lib/stellar/evidenceDigest";
import { ASSET_KEY, VECTOR_SHA256, readVector } from "./fixtures";

const expected = { network: "stellar-testnet", assetKey: ASSET_KEY };

describe("verifyEvidenceBundle", () => {
  it("reports a match for the published bundle, pretty-printed or canonical", async () => {
    for (const name of ["input.json", "canonical.json"] as const) {
      const result = await verifyEvidenceBundle({ bundleText: readVector(name), onchainDigest: VECTOR_SHA256, expected });
      expect(result).toMatchObject({ status: "match", computedDigest: VECTOR_SHA256, onchainDigest: VECTOR_SHA256 });
    }
  });

  it("accepts the on-chain digest in upper case or with a 0x prefix", async () => {
    const result = await verifyEvidenceBundle({ bundleText: readVector("input.json"), onchainDigest: `0x${VECTOR_SHA256.toUpperCase()}` });
    expect(result.status).toBe("match");
  });

  it("reports a mismatch when the bundle was altered", async () => {
    const bundleText = readVector("canonical.json").replace('"score":12', '"score":11');
    const result = await verifyEvidenceBundle({ bundleText, onchainDigest: VECTOR_SHA256, expected });
    expect(result.status).toBe("mismatch");
    expect(result).toMatchObject({ onchainDigest: VECTOR_SHA256 });
    expect((result as { computedDigest: string }).computedDigest).not.toBe(VECTOR_SHA256);
  });

  it("reports a mismatch when the on-chain digest differs by one character", async () => {
    const onchainDigest = `${VECTOR_SHA256.slice(0, 63)}b`;
    const result = await verifyEvidenceBundle({ bundleText: readVector("input.json"), onchainDigest, expected });
    expect(result.status).toBe("mismatch");
  });

  it.each([
    ["null", null],
    ["undefined", undefined],
    ["empty", ""],
    ["malformed", "not-a-digest"],
    ["all zero", "0".repeat(64)],
  ])("never matches when the on-chain digest is %s", async (_name, onchainDigest) => {
    const result = await verifyEvidenceBundle({ bundleText: readVector("input.json"), onchainDigest, expected });
    expect(result).toEqual({ status: "no_onchain_digest", computedDigest: VECTOR_SHA256 });
  });

  it("flags a bundle that belongs to another asset or network before comparing digests", async () => {
    const other = await verifyEvidenceBundle({
      bundleText: readVector("input.json"),
      onchainDigest: VECTOR_SHA256,
      expected: { network: "stellar-pubnet", assetKey: ASSET_KEY },
    });
    expect(other).toMatchObject({ status: "different_subject", bundleNetwork: "stellar-testnet", bundleAssetKey: ASSET_KEY });
  });

  it("returns invalid_bundle with a reason instead of throwing", async () => {
    expect(await verifyEvidenceBundle({ bundleText: "{", onchainDigest: VECTOR_SHA256 })).toMatchObject({
      status: "invalid_bundle",
      code: "invalid_json",
    });
    expect(await verifyEvidenceBundle({ bundleText: '{"schema":"x"}', onchainDigest: VECTOR_SHA256 })).toMatchObject({
      status: "invalid_bundle",
      code: "invalid_schema",
    });
  });
});
