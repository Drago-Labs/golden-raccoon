import {
  createJsonRpcRequester,
  defineEvmRpcError,
  ethBlockHash,
  ethBlockNumber,
  ethCallOrNull,
} from "../_kit";

export const LpRpcError = defineEvmRpcError("LpRpcError");
export type LpRpcError = InstanceType<typeof LpRpcError>;

export interface LpRpc {
  blockNumber(): Promise<bigint>;
  blockHash(block: bigint): Promise<string | null>;
  call(to: string, data: string, block: bigint): Promise<string | null>;
}

export function createHttpLpRpc(url: string, timeoutMs = 12_000): LpRpc {
  const request = createJsonRpcRequester(url, LpRpcError, timeoutMs);
  return {
    blockNumber: () => ethBlockNumber(request),
    blockHash: (block) => ethBlockHash(request, block),
    call: (to, data, block) => ethCallOrNull(request, to, data, block),
  };
}
