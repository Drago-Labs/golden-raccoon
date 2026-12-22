import {
  normalizeFunctionSpecs,
  type ContractFunctionSpec,
} from "../_kit";
import { SEP41_CONFORMANCE_LIMITS } from "./limits";
import type { ContractSpec } from "./schema";

export type SpecReader = {
  readSpec(contractId: string, network: string): Promise<ContractSpec | null>;
};

type RpcNetwork = {
  rpcUrl: string;
};

const NETWORKS: Record<string, RpcNetwork> = {
  "stellar-testnet": { rpcUrl: "https://soroban-testnet.stellar.org" },
  "stellar-pubnet": { rpcUrl: "https://mainnet.sorobanrpc.com" },
};

export { normalizeFunctionSpecs };

async function fetchJson(url: string, body: unknown): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SEP41_CONFORMANCE_LIMITS.rpcTimeoutMs);
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Default SpecReader that asks Soroban RPC for `getContractSpec` when available,
 * falling back to a null result when the method is unsupported or the contract
 * has no published spec.
 */
export function createHttpSpecReader(): SpecReader {
  return {
    async readSpec(contractId, network) {
      const config = NETWORKS[network];
      if (!config) return null;

      const payload = await fetchJson(config.rpcUrl, {
        jsonrpc: "2.0",
        id: 1,
        method: "getContractSpec",
        params: { contractId },
      });

      if (!payload || typeof payload !== "object") return null;
      const result = (payload as { result?: unknown }).result;
      if (!result || typeof result !== "object") return null;

      const record = result as Record<string, unknown>;
      const functions = normalizeFunctionSpecs(
        record.functions ?? record.funcs ?? record.entries ?? record,
      );
      if (functions.length === 0) return null;

      return {
        contractId,
        functions,
        source: "rpc",
      };
    },
  };
}

/** Builds a ContractSpec from a recorded fixture payload. */
export function contractSpecFromRecorded(
  contractId: string,
  functions: ContractFunctionSpec[],
): ContractSpec {
  return { contractId, functions, source: "recorded" };
}
