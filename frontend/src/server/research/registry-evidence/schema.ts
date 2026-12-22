import { z } from "zod";

export const registryEvidenceRequestSchema = z.object({
  network: z.enum(["stellar-testnet", "stellar-pubnet"]),
  assetKey: z.string().trim().min(1).max(180),
});

export type RegistryEvidenceRequest = z.infer<typeof registryEvidenceRequestSchema>;

/**
 * - `linked`: the current record version has an evidence digest on chain.
 * - `no_digest`: a record exists but carries no evidence digest (published
 *   before evidence digests, or through the legacy `publish_risk` call).
 * - `not_published`: the registry has no record for the asset key.
 * - `unavailable`: the registry could not be read; nothing is known.
 */
export type RegistryEvidenceState = "linked" | "no_digest" | "not_published" | "unavailable";

export type RegistryEvidenceRecord = {
  version: number | null;
  reportHash: string | null;
  score: number | null;
  verdict: string | null;
  publisher: string | null;
  evidenceUri: string | null;
  updatedAt: number | null;
  ledger: number | null;
};

export type RegistryEvidenceLink = {
  /** Lowercase hex SHA-256 of the canonical evidence bundle. */
  digest: string;
  reportHash: string | null;
  publisher: string | null;
  version: number | null;
  ledger: number | null;
};

export type RegistryEvidenceReport = {
  state: RegistryEvidenceState;
  network: RegistryEvidenceRequest["network"];
  assetKey: string;
  contractId: string | null;
  assetId: string | null;
  registryVersion: number | null;
  /** Whether the deployed registry exposes the evidence entrypoints at all. */
  registrySupportsEvidence: boolean;
  record: RegistryEvidenceRecord | null;
  evidence: RegistryEvidenceLink | null;
  notice: string;
};
