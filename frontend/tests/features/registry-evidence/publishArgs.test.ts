import { scValToNative } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import {
  PUBLISH_RISK_METHOD,
  PUBLISH_RISK_WITH_EVIDENCE_METHOD,
  buildPublishRiskInvocation,
  registrySupportsEvidence,
} from "@/server/stellar/riskPublishArgs";
import { PUBLISHER, REPORT_HASH, VECTOR_SHA256, hexBytes } from "./fixtures";

const base = {
  publisher: PUBLISHER,
  assetId: hexBytes("ab".repeat(32)),
  networkShortName: "testnet",
  assetLabel: "USDC",
  score: 18,
  confidenceBps: 5000,
  verdict: "low",
  reportHash: hexBytes(REPORT_HASH),
  evidenceUri: "",
  updatedAt: 1_700_000_000,
};

describe("risk publication invocation", () => {
  it("appends the evidence digest as the final argument of publish_risk_with_evidence", () => {
    const { method, args } = buildPublishRiskInvocation({ ...base, evidenceDigest: hexBytes(VECTOR_SHA256) });
    expect(method).toBe(PUBLISH_RISK_WITH_EVIDENCE_METHOD);
    expect(args).toHaveLength(11);
    expect(Buffer.from(scValToNative(args[10]) as Uint8Array).toString("hex")).toBe(VECTOR_SHA256);
    expect(Buffer.from(scValToNative(args[7]) as Uint8Array).toString("hex")).toBe(REPORT_HASH);
    expect(scValToNative(args[0])).toBe(PUBLISHER);
  });

  it("keeps the original publish_risk call when no digest is given", () => {
    const legacy = buildPublishRiskInvocation(base);
    const withEvidence = buildPublishRiskInvocation({ ...base, evidenceDigest: hexBytes(VECTOR_SHA256) });
    expect(legacy.method).toBe(PUBLISH_RISK_METHOD);
    expect(legacy.args).toHaveLength(10);
    expect(legacy.args.map((arg) => scValToNative(arg))).toEqual(withEvidence.args.slice(0, 10).map((arg) => scValToNative(arg)));
    expect(scValToNative(legacy.args[5])).toBe(5000);
  });

  it("refuses placeholder or malformed digests", () => {
    expect(() => buildPublishRiskInvocation({ ...base, evidenceDigest: new Uint8Array(32) })).toThrow(/non-zero 32-byte/);
    expect(() => buildPublishRiskInvocation({ ...base, evidenceDigest: new Uint8Array(31).fill(1) })).toThrow(/non-zero 32-byte/);
    expect(() => buildPublishRiskInvocation({ ...base, reportHash: new Uint8Array(4) })).toThrow(/32 bytes/);
  });

  it("uses evidence only for registry interface version 2 and later", () => {
    expect(registrySupportsEvidence(2)).toBe(true);
    expect(registrySupportsEvidence(BigInt(3))).toBe(true);
    expect(registrySupportsEvidence(1)).toBe(false);
    expect(registrySupportsEvidence(null)).toBe(false);
    expect(registrySupportsEvidence("2")).toBe(false);
  });
});
