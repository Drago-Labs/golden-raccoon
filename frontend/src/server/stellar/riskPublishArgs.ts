import { Address, nativeToScVal, type xdr } from "@stellar/stellar-sdk";

/** Original registry entrypoint; carries no evidence digest. */
export const PUBLISH_RISK_METHOD = "publish_risk";
/** Entrypoint that also stores the SHA-256 digest of the evidence bundle. */
export const PUBLISH_RISK_WITH_EVIDENCE_METHOD = "publish_risk_with_evidence";
/** First registry interface version that exposes the evidence entrypoints. */
export const EVIDENCE_REGISTRY_VERSION = 2;

export const RISK_PUBLICATION_METHODS: readonly string[] = [PUBLISH_RISK_METHOD, PUBLISH_RISK_WITH_EVIDENCE_METHOD];

export type PublishRiskInvocationInput = {
  publisher: string;
  assetId: Uint8Array;
  networkShortName: string;
  assetLabel: string;
  score: number;
  confidenceBps: number;
  verdict: string;
  reportHash: Uint8Array;
  evidenceUri: string;
  updatedAt: number;
  /** 32-byte evidence digest. Omit for registries that predate evidence digests. */
  evidenceDigest?: Uint8Array;
};

export function registrySupportsEvidence(contractVersion: unknown): boolean {
  const version = typeof contractVersion === "bigint" ? Number(contractVersion) : contractVersion;
  return typeof version === "number" && Number.isInteger(version) && version >= EVIDENCE_REGISTRY_VERSION;
}

/**
 * Build the method name and positional arguments for a risk publication.
 * The argument order mirrors `soroban/contracts/risk-registry`; the evidence
 * digest, when present, is the final argument of `publish_risk_with_evidence`.
 */
export function buildPublishRiskInvocation(input: PublishRiskInvocationInput): { method: string; args: xdr.ScVal[] } {
  if (input.assetId.length !== 32 || input.reportHash.length !== 32) {
    throw new Error("Risk publication asset id and report hash must be 32 bytes.");
  }
  const args = [
    new Address(input.publisher).toScVal(),
    nativeToScVal(input.assetId),
    nativeToScVal(input.networkShortName, { type: "symbol" }),
    nativeToScVal(input.assetLabel),
    nativeToScVal(input.score, { type: "u32" }),
    nativeToScVal(input.confidenceBps, { type: "u32" }),
    nativeToScVal(input.verdict.slice(0, 32), { type: "symbol" }),
    nativeToScVal(input.reportHash),
    nativeToScVal(input.evidenceUri),
    nativeToScVal(input.updatedAt, { type: "u64" }),
  ];
  if (!input.evidenceDigest) return { method: PUBLISH_RISK_METHOD, args };
  if (input.evidenceDigest.length !== 32 || input.evidenceDigest.every((byte) => byte === 0)) {
    throw new Error("Evidence digest must be a non-zero 32-byte SHA-256 digest.");
  }
  return { method: PUBLISH_RISK_WITH_EVIDENCE_METHOD, args: [...args, nativeToScVal(input.evidenceDigest)] };
}
