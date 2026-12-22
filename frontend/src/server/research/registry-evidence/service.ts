import { normalizeDigestHex } from "@/lib/stellar/evidenceDigest";
import { registrySupportsEvidence } from "@/server/stellar/riskPublishArgs";
import { RegistryEvidenceError } from "./errors";
import { liveRegistryEvidenceReader, type RegistryEvidenceReader } from "./registryReader";
import {
  registryEvidenceRequestSchema,
  type RegistryEvidenceLink,
  type RegistryEvidenceRecord,
  type RegistryEvidenceReport,
} from "./schema";

const ZERO_DIGEST = "0".repeat(64);

function toSafeNumber(value: unknown): number | null {
  const numeric = typeof value === "bigint" ? Number(value) : value;
  return typeof numeric === "number" && Number.isSafeInteger(numeric) ? numeric : null;
}

function toText(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function toRecord(raw: Record<string, unknown>): RegistryEvidenceRecord {
  return {
    version: toSafeNumber(raw.version),
    reportHash: normalizeDigestHex(raw.report_hash),
    score: toSafeNumber(raw.score),
    verdict: toText(raw.verdict),
    publisher: toText(raw.publisher),
    evidenceUri: toText(raw.evidence_uri),
    updatedAt: toSafeNumber(raw.updated_at),
    ledger: toSafeNumber(raw.ledger),
  };
}

/**
 * A link is only reported when it carries a usable digest and belongs to the
 * record version being shown; anything else is treated as "no digest".
 */
function toLink(raw: Record<string, unknown> | null, record: RegistryEvidenceRecord): RegistryEvidenceLink | null {
  if (!raw) return null;
  const digest = normalizeDigestHex(raw.evidence_digest);
  if (!digest || digest === ZERO_DIGEST) return null;
  const version = toSafeNumber(raw.version);
  if (version === null || version !== record.version) return null;
  return {
    digest,
    reportHash: normalizeDigestHex(raw.report_hash),
    publisher: toText(raw.publisher),
    version,
    ledger: toSafeNumber(raw.ledger),
  };
}

/** Look up the on-chain evidence digest for an asset key. Read-only. */
export async function lookupRegistryEvidence(
  input: unknown,
  dependencies: { reader?: RegistryEvidenceReader } = {},
): Promise<RegistryEvidenceReport> {
  const parsed = registryEvidenceRequestSchema.safeParse(input);
  if (!parsed.success) {
    throw new RegistryEvidenceError("invalid_request", "Expected a Stellar network and an asset key.", parsed.error.flatten());
  }
  const request = parsed.data;
  const reader = dependencies.reader ?? liveRegistryEvidenceReader;
  const base = { network: request.network, assetKey: request.assetKey };

  let snapshot;
  try {
    snapshot = await reader.read(request);
  } catch {
    return {
      ...base,
      state: "unavailable",
      contractId: null,
      assetId: null,
      registryVersion: null,
      registrySupportsEvidence: false,
      record: null,
      evidence: null,
      notice: "The Risk Registry could not be read. This says nothing about whether an evidence digest exists; try again later.",
    };
  }

  const supportsEvidence = registrySupportsEvidence(snapshot.registryVersion);
  const shared = {
    ...base,
    contractId: snapshot.contractId,
    assetId: snapshot.assetId,
    registryVersion: snapshot.registryVersion,
    registrySupportsEvidence: supportsEvidence,
  };

  if (!snapshot.record) {
    return {
      ...shared,
      state: "not_published",
      record: null,
      evidence: null,
      notice: "The registry has no risk record for this asset key on this network.",
    };
  }

  const record = toRecord(snapshot.record);
  const evidence = supportsEvidence ? toLink(snapshot.evidence, record) : null;
  if (!evidence) {
    return {
      ...shared,
      state: "no_digest",
      record,
      evidence: null,
      notice: supportsEvidence
        ? "This record version was published without an evidence digest, so an evidence bundle cannot be checked against it."
        : "This registry deployment predates evidence digests, so an evidence bundle cannot be checked against it.",
    };
  }

  return {
    ...shared,
    state: "linked",
    record,
    evidence,
    notice: "The evidence digest below is stored on chain for the current record version.",
  };
}
