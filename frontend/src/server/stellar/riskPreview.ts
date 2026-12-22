import "server-only";

import { BASE_FEE, SorobanDataBuilder, TransactionBuilder } from "@stellar/stellar-sdk";
import { createStellarRpcServer } from "@/server/stellar/client";
import { buildRiskPublicationOperation } from "@/server/stellar/riskRegistry";
import type { StellarNetworkId } from "@/lib/stellar/config";

export type RiskPublicationPreview = {
  xdr: string;
  network: string;
  networkPassphrase: string;
  contractId: string;
  publisher: string;
  assetId: string;
  reportHash: string;
  reportJson: string;
  /** Hex SHA-256 of the canonical evidence bundle. */
  evidenceDigest: string;
  /** Canonical evidence bundle; its UTF-8 bytes hash to `evidenceDigest`. */
  evidenceBundleJson: string;
  /** False when the deployed registry predates evidence digests and the legacy call is used. */
  evidenceDigestOnChain: boolean;
  expiresAt: number;
  fee: number;
  footprint: {
    readOnly: number;
    readWrite: number;
    hasRestoreEntry: boolean;
  };
  simulationPassed: boolean;
  minResourceFee?: string;
  assetLabel: string;
  score: number;
  verdict: string;
};

export async function getRiskPublicationPreview(
  networkId: StellarNetworkId,
  publication: {
    publisher: string;
    assetKey: string;
    assetLabel: string;
    score: number;
    confidenceBps?: number;
    verdict: string;
    evidenceUri: string;
    updatedAt: number;
    report: unknown;
  },
): Promise<RiskPublicationPreview> {
  const { network, server } = createStellarRpcServer(networkId);
  if (!network) throw new Error("Unsupported Stellar network: " + networkId);

  const source = await server.getAccount(publication.publisher);
  const built = await buildRiskPublicationOperation(networkId, publication);
  const { operation, contractId, assetId, reportHash, reportJson } = built;

  // Build the transaction
  const transaction = new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: network.networkPassphrase })
    .addOperation(operation)
    .setTimeout(120)
    .build();

  // Prepare (simulate + populate resources) the transaction
  const prepared = await server.prepareTransaction(transaction);

  // Extract footprint from the transaction's soroban data after preparation
  let readOnlyCount = 0;
  let readWriteCount = 0;
  const hasRestoreEntry = false;
  let minResourceFee: string | undefined;

  try {
    // sorobanData exists at runtime on the prepared Transaction but is not in the type declarations.
    // SorobanDataBuilder accepts Buffer | Uint8Array | xdr.SorobanTransactionData | string.
    const rawData = (prepared as { sorobanData?: Buffer | Uint8Array | string }).sorobanData;
    if (rawData) {
      const builder = new SorobanDataBuilder(rawData);
      readOnlyCount = builder.getReadOnly().length;
      readWriteCount = builder.getReadWrite().length;
    }
    // Use the prepared transaction's fee as a proxy for the resource fee
    minResourceFee = prepared.fee;
  } catch {
    // Soroban data may not be present for non-soroban transactions
  }

  return {
    xdr: prepared.toXDR(),
    network: network.id,
    networkPassphrase: network.networkPassphrase,
    contractId,
    publisher: publication.publisher,
    assetId,
    reportHash,
    reportJson,
    evidenceDigest: built.evidenceDigest,
    evidenceBundleJson: built.evidenceBundleJson,
    evidenceDigestOnChain: built.evidenceDigestOnChain,
    expiresAt: Date.now() + 120_000,
    fee: Number(prepared.fee),
    footprint: {
      readOnly: readOnlyCount,
      readWrite: readWriteCount,
      hasRestoreEntry,
    },
    simulationPassed: true,
    minResourceFee,
    assetLabel: publication.assetLabel,
    score: publication.score,
    verdict: publication.verdict,
  };
}
