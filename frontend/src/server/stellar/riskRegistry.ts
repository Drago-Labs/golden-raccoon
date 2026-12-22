import "server-only";

import { createHash } from "node:crypto";
import { Address, BASE_FEE, Contract, TransactionBuilder, nativeToScVal, scValToNative, xdr } from "@stellar/stellar-sdk";
import {
  createStellarRpcDataLayer,
  createStellarRpcServer,
} from "@/server/stellar/client";
import type { StellarNetworkId } from "@/lib/stellar/config";
import { getStellarNetwork, getStellarRegistryContractId } from "@/lib/stellar/config";
import { buildEvidenceBundle, digestEvidenceBundle, hexToBytes } from "@/lib/stellar/evidenceDigest";
import {
  RISK_PUBLICATION_METHODS,
  buildPublishRiskInvocation,
  registrySupportsEvidence,
} from "@/server/stellar/riskPublishArgs";

export type RiskRegistryPublication = {
  publisher: string;
  assetKey: string;
  assetLabel: string;
  score: number;
  confidenceBps: number;
  verdict: string;
  evidenceUri: string;
  updatedAt: number;
  report: unknown;
};

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, entry]) => [key, stableValue(entry)]));
  }
  return value;
}

export function canonicalReportJson(report: unknown) {
  return JSON.stringify(stableValue(report));
}

export function sha256Bytes(value: string) {
  return new Uint8Array(createHash("sha256").update(value).digest());
}

export function getRiskRegistryContractId(network: StellarNetworkId) {
  const config = getStellarNetwork(network);
  return config ? getStellarRegistryContractId(config) : undefined;
}

function requireRegistry(network: StellarNetworkId) {
  const contractId = getRiskRegistryContractId(network);
  if (!contractId) throw new Error(`Risk registry is not deployed for ${network}.`);
  return new Contract(contractId);
}

function assertRiskPublicationTransaction(transaction: ReturnType<typeof TransactionBuilder.fromXDR>, contractId: string) {
  if ("innerTransaction" in transaction) throw new Error("Fee-bump transactions are not accepted by the risk registry relay.");
  if (transaction.operations.length !== 1) throw new Error("Risk publication must contain exactly one operation.");
  if (transaction.signatures.length === 0) throw new Error("Risk publication transaction is not signed.");

  const operation = transaction.operations[0];
  if (operation.type !== "invokeHostFunction" || operation.func.switch().name !== "hostFunctionTypeInvokeContract") {
    throw new Error("Only a risk registry contract invocation can be submitted.");
  }

  const invocation = operation.func.value() as xdr.InvokeContractArgs;
  const target = Address.fromScAddress(invocation.contractAddress()).toString();
  const method = invocation.functionName().toString("utf-8");
  const publisherArgument = invocation.args()[0];
  const publisher = publisherArgument ? Address.fromScVal(publisherArgument).toString() : undefined;

  if (target !== contractId || !RISK_PUBLICATION_METHODS.includes(method)) {
    throw new Error("The signed transaction does not target the configured risk registry publication method.");
  }
  if (!publisher || publisher !== transaction.source) {
    throw new Error("The transaction source must match the risk publication publisher.");
  }
}

const READ_SOURCE_ACCOUNT = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";

/** Simulate a read-only registry call and return its decoded value (`null` for void). */
async function simulateRegistryRead(networkId: StellarNetworkId, method: string, args: xdr.ScVal[]) {
  const { network, server } = createStellarRpcServer(networkId);
  const registry = requireRegistry(network.id);
  const source = await server.getAccount(READ_SOURCE_ACCOUNT);
  const transaction = new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: network.networkPassphrase })
    .addOperation(registry.call(method, ...args))
    .setTimeout(30)
    .build();
  const simulation = await createStellarRpcDataLayer(networkId).simulateTransaction(transaction);
  const retval = "result" in simulation.value ? simulation.value.result?.retval : undefined;

  // `scValToNative` maps a void return value (e.g. `Option::None`) to null.
  return retval ? ((scValToNative(retval) ?? null) as unknown) : null;
}

/** Interface version reported by the deployed registry (`contract_version`). */
export async function readRegistryContractVersion(networkId: StellarNetworkId) {
  const version = await simulateRegistryRead(networkId, "contract_version", []);
  return typeof version === "bigint" ? Number(version) : typeof version === "number" ? version : null;
}

/**
 * Build the publication operation shared by the prepare and preview routes.
 *
 * The evidence bundle is derived from the same publication data that is being
 * published and its digest is added to the contract call whenever the deployed
 * registry supports it. Registries that predate evidence digests still receive
 * the original `publish_risk` call, and `evidenceDigestOnChain` reports that
 * the digest was not recorded.
 */
export async function buildRiskPublicationOperation(
  networkId: StellarNetworkId,
  publication: Omit<RiskRegistryPublication, "confidenceBps"> & { confidenceBps?: number },
) {
  const { network } = createStellarRpcServer(networkId);
  const registry = requireRegistry(network.id);
  const reportJson = canonicalReportJson(publication.report);
  if (Buffer.byteLength(reportJson, "utf8") > 100_000) throw new Error("Risk report payload is too large.");
  const assetId = sha256Bytes(`${network.id}:${publication.assetKey}`);
  const reportHash = sha256Bytes(reportJson);
  const reportHashHex = Buffer.from(reportHash).toString("hex");
  const evidence = await digestEvidenceBundle(buildEvidenceBundle({
    network: network.id,
    assetKey: publication.assetKey,
    evidenceUri: publication.evidenceUri,
    reportHash: reportHashHex,
    report: publication.report,
  }));
  const registryVersion = await readRegistryContractVersion(network.id);
  const evidenceDigestOnChain = registrySupportsEvidence(registryVersion);
  const invocation = buildPublishRiskInvocation({
    publisher: publication.publisher,
    assetId,
    networkShortName: network.shortName,
    assetLabel: publication.assetLabel,
    score: publication.score,
    confidenceBps: publication.confidenceBps ?? 5000,
    verdict: publication.verdict,
    reportHash,
    evidenceUri: publication.evidenceUri,
    updatedAt: publication.updatedAt,
    evidenceDigest: evidenceDigestOnChain ? hexToBytes(evidence.digest) : undefined,
  });

  return {
    operation: registry.call(invocation.method, ...invocation.args),
    contractId: registry.contractId(),
    assetId: Buffer.from(assetId).toString("hex"),
    reportHash: reportHashHex,
    reportJson,
    evidenceDigest: evidence.digest,
    evidenceBundleJson: evidence.canonicalJson,
    evidenceDigestOnChain,
    registryVersion,
  };
}

export async function prepareRiskPublication(networkId: StellarNetworkId, publication: RiskRegistryPublication) {
  const { network, server } = createStellarRpcServer(networkId);
  const source = await server.getAccount(publication.publisher);
  const built = await buildRiskPublicationOperation(networkId, publication);
  const operation = built.operation;
  const transaction = new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: network.networkPassphrase })
    .addOperation(operation)
    .setTimeout(120)
    .build();
  const prepared = await server.prepareTransaction(transaction);

  return {
    xdr: prepared.toXDR(),
    network: network.id,
    networkPassphrase: network.networkPassphrase,
    contractId: built.contractId,
    source: publication.publisher,
    assetId: built.assetId,
    reportHash: built.reportHash,
    reportJson: built.reportJson,
    evidenceDigest: built.evidenceDigest,
    evidenceBundleJson: built.evidenceBundleJson,
    evidenceDigestOnChain: built.evidenceDigestOnChain,
    expiresAt: Date.now() + 120_000,
  };
}

export async function submitRiskPublication(networkId: StellarNetworkId, signedXdr: string) {
  const { network } = createStellarRpcServer(networkId);
  const registry = requireRegistry(network.id);
  const transaction = TransactionBuilder.fromXDR(signedXdr, network.networkPassphrase);
  assertRiskPublicationTransaction(transaction, registry.contractId());
  const submitted = await createStellarRpcDataLayer(networkId).submitTransaction(
    transaction,
  );

  return {
    network: network.id,
    hash: submitted.value.hash,
    status: submitted.value.status,
    errorResultXdr: submitted.value.errorResult?.toXDR("base64"),
    latestLedger: submitted.value.latestLedger,
    latestLedgerCloseTime: submitted.value.latestLedgerCloseTime,
    providerMeta: submitted.meta,
  };
}

export async function getRiskPublicationStatus(networkId: StellarNetworkId, hash: string) {
  const network = getStellarNetwork(networkId);
  if (!network) throw new Error(`Unsupported Stellar network: ${networkId}`);
  const result = await createStellarRpcDataLayer(networkId).pollTransaction(hash);

  return {
    network: network.id,
    hash,
    status: result.value.status,
    ledger: "ledger" in result.value ? result.value.ledger : undefined,
    createdAt: "createdAt" in result.value ? result.value.createdAt : undefined,
    providerMeta: result.meta,
  };
}

export async function readRiskRecord(networkId: StellarNetworkId, assetKey: string) {
  const { network, server } = createStellarRpcServer(networkId);
  const registry = requireRegistry(network.id);
  const assetId = sha256Bytes(`${network.id}:${assetKey}`);
  const source = await server.getAccount("GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF");
  const transaction = new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: network.networkPassphrase })
    .addOperation(registry.call("get_risk", nativeToScVal(assetId), nativeToScVal(network.shortName, { type: "symbol" })))
    .setTimeout(30)
    .build();
  const simulation = await createStellarRpcDataLayer(
    networkId,
  ).simulateTransaction(transaction);

  if (
    !("result" in simulation.value) ||
    !simulation.value.result?.retval ||
    simulation.value.result.retval.switch() === xdr.ScValType.scvVoid()
  )
    return null;
  return scValToNative(simulation.value.result.retval) as Record<string, unknown>;
}

/**
 * Read what the registry holds for an asset key: the record, the evidence link
 * for its current version, and the interface version of the deployment.
 * `evidence` is `null` for legacy publications and for registries that predate
 * evidence digests (those are never asked for `get_evidence`).
 */
export async function readRegistryEvidence(networkId: StellarNetworkId, assetKey: string) {
  const { network } = createStellarRpcServer(networkId);
  const registry = requireRegistry(network.id);
  const assetId = sha256Bytes(`${network.id}:${assetKey}`);
  const registryVersion = await readRegistryContractVersion(network.id);
  const key = () => [nativeToScVal(assetId), nativeToScVal(network.shortName, { type: "symbol" })];
  const record = await simulateRegistryRead(network.id, "get_risk", key());
  const evidence = record && registrySupportsEvidence(registryVersion)
    ? await simulateRegistryRead(network.id, "get_evidence", key())
    : null;

  return {
    contractId: registry.contractId(),
    assetId: Buffer.from(assetId).toString("hex"),
    registryVersion,
    record: record && typeof record === "object" ? (record as Record<string, unknown>) : null,
    evidence: evidence && typeof evidence === "object" ? (evidence as Record<string, unknown>) : null,
  };
}
