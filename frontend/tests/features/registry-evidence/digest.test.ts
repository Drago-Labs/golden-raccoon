import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  EVIDENCE_BUNDLE_SCHEMA,
  EvidenceBundleError,
  buildEvidenceBundle,
  canonicalizeEvidenceJson,
  digestEvidenceBundle,
  hexToBytes,
  normalizeDigestHex,
  parseEvidenceBundle,
  sha256Hex,
} from "@/lib/stellar/evidenceDigest";
import { ASSET_KEY, REPORT_HASH, VECTOR_SHA256, hexBytes, readVector } from "./fixtures";

describe("evidence digest test vector", () => {
  it("canonicalises the pretty-printed input to the fixed canonical bytes", () => {
    const bundle = parseEvidenceBundle(readVector("input.json"));
    expect(canonicalizeEvidenceJson(bundle)).toBe(readVector("canonical.json"));
  });

  it("produces the fixed SHA-256 digest that the contract tests also assert", async () => {
    const result = await digestEvidenceBundle(parseEvidenceBundle(readVector("input.json")));
    expect(result.digest).toBe(VECTOR_SHA256);
    expect(readVector("sha256").trim()).toBe(VECTOR_SHA256);
    expect(result.byteLength).toBe(Buffer.byteLength(readVector("canonical.json"), "utf8"));
  });

  it("agrees with an independent SHA-256 over the canonical file bytes", () => {
    expect(createHash("sha256").update(readVector("canonical.json"), "utf8").digest("hex")).toBe(VECTOR_SHA256);
  });

  it("is stable when the canonical form is parsed and digested again", async () => {
    const result = await digestEvidenceBundle(parseEvidenceBundle(readVector("canonical.json")));
    expect(result.canonicalJson).toBe(readVector("canonical.json"));
    expect(result.digest).toBe(VECTOR_SHA256);
  });

  it("changes when any evidence value changes", async () => {
    const bundle = parseEvidenceBundle(readVector("input.json"));
    const tampered = structuredClone(bundle);
    (tampered.evidence.analysisChecks as Array<{ score: number }>)[0].score = 13;
    expect((await digestEvidenceBundle(tampered)).digest).not.toBe(VECTOR_SHA256);
  });
});

describe("sha256Hex", () => {
  it("matches the NIST vectors", async () => {
    expect(await sha256Hex(new Uint8Array())).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(await sha256Hex(new TextEncoder().encode("abc"))).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("hashes only the viewed bytes of a larger buffer", async () => {
    const backing = new TextEncoder().encode("xxabcxx");
    expect(await sha256Hex(backing.subarray(2, 5))).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});

describe("buildEvidenceBundle", () => {
  const report = {
    id: "report-1",
    summary: "not evidence",
    buyRisk: 18,
    sources: [{ label: "Horizon", url: "https://horizon-testnet.stellar.org" }],
    missingData: [],
    agentCards: [{ agent: "liquidity", score: 12, extra: undefined }],
    dataQuality: null,
  };
  const input = { network: "stellar-testnet", assetKey: ASSET_KEY, evidenceUri: "", reportHash: REPORT_HASH, report };

  it("copies the evidence sections of the report and binds the publication target", () => {
    expect(buildEvidenceBundle(input)).toEqual({
      schema: EVIDENCE_BUNDLE_SCHEMA,
      network: "stellar-testnet",
      assetKey: ASSET_KEY,
      evidenceUri: "",
      reportHash: REPORT_HASH,
      evidence: {
        sources: [{ label: "Horizon", url: "https://horizon-testnet.stellar.org" }],
        missingData: [],
        agentCards: [{ agent: "liquidity", score: 12 }],
      },
    });
  });

  it("yields an empty evidence section for reports without evidence fields", () => {
    expect(buildEvidenceBundle({ ...input, report: "n/a" }).evidence).toEqual({});
    expect(buildEvidenceBundle({ ...input, report: {} }).evidence).toEqual({});
  });

  it("gives different digests for different assets, networks and report hashes", async () => {
    const base = (await digestEvidenceBundle(buildEvidenceBundle(input))).digest;
    const variants = [
      { ...input, assetKey: "XLM" },
      { ...input, network: "stellar-pubnet" },
      { ...input, reportHash: "11".repeat(32) },
      { ...input, evidenceUri: "ipfs://x" },
    ];
    for (const variant of variants) {
      expect((await digestEvidenceBundle(buildEvidenceBundle(variant))).digest).not.toBe(base);
    }
  });

  it("is deterministic for reordered report members", async () => {
    const reordered = { agentCards: report.agentCards, missingData: [], sources: [{ url: "https://horizon-testnet.stellar.org", label: "Horizon" }] };
    const left = await digestEvidenceBundle(buildEvidenceBundle(input));
    const right = await digestEvidenceBundle(buildEvidenceBundle({ ...input, report: reordered }));
    expect(right.digest).toBe(left.digest);
  });
});

describe("parseEvidenceBundle", () => {
  const valid = { schema: EVIDENCE_BUNDLE_SCHEMA, network: "stellar-testnet", assetKey: "XLM", evidenceUri: "", reportHash: REPORT_HASH, evidence: {} };

  it.each([
    ["not JSON", "{", "invalid_json"],
    ["an array", "[]", "invalid_schema"],
    ["another schema", JSON.stringify({ ...valid, schema: "other" }), "invalid_schema"],
    ["unknown members", JSON.stringify({ ...valid, extra: 1 }), "invalid_schema"],
    ["a missing asset key", JSON.stringify({ ...valid, assetKey: "" }), "invalid_field"],
    ["an uppercase report hash", JSON.stringify({ ...valid, reportHash: REPORT_HASH.toUpperCase() }), "invalid_field"],
    ["non-object evidence", JSON.stringify({ ...valid, evidence: [] }), "invalid_field"],
  ])("rejects %s", (_name, text, code) => {
    try {
      parseEvidenceBundle(text);
      expect.unreachable("expected the bundle to be rejected");
    } catch (error) {
      expect(error).toBeInstanceOf(EvidenceBundleError);
      expect((error as EvidenceBundleError).code).toBe(code);
    }
  });

  it("accepts a valid bundle", () => {
    expect(parseEvidenceBundle(JSON.stringify(valid))).toEqual(valid);
  });
});

describe("digest encoding helpers", () => {
  it("normalises hex text and raw bytes", () => {
    expect(normalizeDigestHex(VECTOR_SHA256.toUpperCase())).toBe(VECTOR_SHA256);
    expect(normalizeDigestHex(`0x${VECTOR_SHA256}`)).toBe(VECTOR_SHA256);
    expect(normalizeDigestHex(hexBytes(VECTOR_SHA256))).toBe(VECTOR_SHA256);
    expect(normalizeDigestHex(Buffer.from(VECTOR_SHA256, "hex"))).toBe(VECTOR_SHA256);
  });

  it("rejects anything that is not a 32-byte digest", () => {
    expect(normalizeDigestHex("abc")).toBeNull();
    expect(normalizeDigestHex(new Uint8Array(31))).toBeNull();
    expect(normalizeDigestHex(undefined)).toBeNull();
    expect(normalizeDigestHex(12)).toBeNull();
  });

  it("round-trips hex to bytes", () => {
    expect(normalizeDigestHex(hexToBytes(VECTOR_SHA256))).toBe(VECTOR_SHA256);
    expect(() => hexToBytes("zz")).toThrow(EvidenceBundleError);
  });
});
