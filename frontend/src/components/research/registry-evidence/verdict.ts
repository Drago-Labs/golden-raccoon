import type { EvidenceVerification } from "@/lib/stellar/evidenceDigest";
import type { RegistryEvidenceReport } from "@/server/research/registry-evidence/schema";

export type EvidenceVerdictTone = "success" | "warning" | "danger" | "neutral";

export type EvidenceVerdict = {
  kind:
    | "match"
    | "mismatch"
    | "different_subject"
    | "invalid_bundle"
    | "no_digest"
    | "not_published"
    | "unavailable"
    | "digest_only";
  tone: EvidenceVerdictTone;
  /** Short status text; always shown next to an icon, never as colour alone. */
  label: string;
  /** One-sentence explanation, also announced to assistive technology. */
  message: string;
};

/**
 * Turn the registry lookup and the local recomputation into the single result
 * shown to the user. "Verified" is only ever returned for an exact digest
 * match against a digest that is currently on chain.
 */
export function describeEvidenceVerdict(
  report: RegistryEvidenceReport,
  verification: EvidenceVerification | null,
): EvidenceVerdict {
  if (report.state === "unavailable") {
    return { kind: "unavailable", tone: "warning", label: "Registry unavailable", message: report.notice };
  }
  if (verification?.status === "invalid_bundle") {
    return { kind: "invalid_bundle", tone: "danger", label: "Bundle not valid", message: verification.reason };
  }
  if (verification?.status === "different_subject") {
    return {
      kind: "different_subject",
      tone: "danger",
      label: "Bundle is for a different asset",
      message: `This bundle describes ${verification.bundleAssetKey} on ${verification.bundleNetwork}, not ${report.assetKey} on ${report.network}.`,
    };
  }
  if (report.state === "not_published") {
    return { kind: "not_published", tone: "neutral", label: "Not published", message: report.notice };
  }
  if (report.state === "no_digest" || !report.evidence) {
    return { kind: "no_digest", tone: "warning", label: "No on-chain evidence digest", message: report.notice };
  }
  if (!verification) {
    return {
      kind: "digest_only",
      tone: "neutral",
      label: "On-chain digest found",
      message: "Supply the evidence bundle to check it against this digest.",
    };
  }
  if (verification.status === "match") {
    return {
      kind: "match",
      tone: "success",
      label: "Verified: digests match",
      message: "The bundle is byte-for-byte the evidence bundle recorded for this publication.",
    };
  }
  if (verification.status === "mismatch") {
    return {
      kind: "mismatch",
      tone: "danger",
      label: "Mismatch: digests differ",
      message: "The bundle is not the evidence bundle recorded for the current version of this publication.",
    };
  }
  return { kind: "no_digest", tone: "warning", label: "No on-chain evidence digest", message: report.notice };
}
