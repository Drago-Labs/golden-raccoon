import type { RegistryEvidenceRequest } from "./schema";

/** Raw registry values as decoded from Soroban (`bigint`, byte arrays, strings). */
export type RegistryEvidenceSnapshot = {
  contractId: string;
  assetId: string;
  registryVersion: number | null;
  record: Record<string, unknown> | null;
  evidence: Record<string, unknown> | null;
};

export type RegistryEvidenceReader = {
  read(request: RegistryEvidenceRequest): Promise<RegistryEvidenceSnapshot>;
};

/** Reads the configured Risk Registry through read-only RPC simulation. */
export const liveRegistryEvidenceReader: RegistryEvidenceReader = {
  async read(request) {
    const { readRegistryEvidence } = await import("@/server/stellar/riskRegistry");
    return readRegistryEvidence(request.network, request.assetKey);
  },
};
