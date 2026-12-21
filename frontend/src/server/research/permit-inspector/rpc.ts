import {
  createJsonRpcRequester,
  defineEvmRpcError,
  ethBlockNumber,
  ethCallOrNull,
} from "../_kit";

export const PermitRpcError = defineEvmRpcError("PermitRpcError");
export type PermitRpcError = InstanceType<typeof PermitRpcError>;

export interface PermitRpc {
  blockNumber(): Promise<bigint>;
  call(to: string, data: string, block: bigint): Promise<string | null>;
}

export function createHttpPermitRpc(url: string, timeoutMs = 12_000): PermitRpc {
  const request = createJsonRpcRequester(url, PermitRpcError, timeoutMs);
  return {
    blockNumber: () => ethBlockNumber(request),
    call: (to, data, block) => ethCallOrNull(request, to, data, block),
  };
}
