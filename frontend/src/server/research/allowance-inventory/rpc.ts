import {
  createJsonRpcRequester,
  defineEvmRpcError,
  ethBlockHash,
  ethBlockNumber,
  toHexQuantity,
} from "../_kit";

export type RpcLog = {
  address: string;
  topics: string[];
  data: string;
  blockNumber?: string;
  blockHash?: string;
};

export const AllowanceProviderError = defineEvmRpcError("AllowanceProviderError");
export type AllowanceProviderError = InstanceType<typeof AllowanceProviderError>;

export interface AllowanceRpc {
  blockNumber(): Promise<bigint>;
  blockHash(block: bigint): Promise<string | null>;
  logs(input: { fromBlock: bigint; toBlock: bigint; topics: (string | null)[] }): Promise<RpcLog[]>;
  call(to: string, data: string, block: bigint): Promise<string>;
}

export function createHttpAllowanceRpc(url: string, timeoutMs = 12_000): AllowanceRpc {
  const request = createJsonRpcRequester(url, AllowanceProviderError, timeoutMs);
  return {
    blockNumber: () => ethBlockNumber(request),
    blockHash: (block) => ethBlockHash(request, block),
    logs(input) {
      return request<RpcLog[]>("eth_getLogs", [
        { fromBlock: toHexQuantity(input.fromBlock), toBlock: toHexQuantity(input.toBlock), topics: input.topics },
      ]);
    },
    call(to, data, block) {
      return request<string>("eth_call", [{ to, data }, toHexQuantity(block)]);
    },
  };
}
