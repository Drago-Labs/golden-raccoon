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
  transactionHash?: string;
  logIndex?: string | number;
};

export const AuthorityProviderError = defineEvmRpcError("AuthorityProviderError");
export type AuthorityProviderError = InstanceType<typeof AuthorityProviderError>;

/**
 * Read port for authority history.
 *
 * Only block, hash and log reads exist — nothing that could grant a role,
 * transfer ownership, or change a proxy admin.
 */
export type AuthorityRpc = {
  blockNumber(): Promise<bigint>;
  blockHash(block: bigint): Promise<string | null>;
  logs(input: {
    address: string;
    fromBlock: bigint;
    toBlock: bigint;
    topics: (string | string[] | null)[];
  }): Promise<RpcLog[]>;
};

export function createHttpAuthorityRpc(url: string, timeoutMs = 12_000): AuthorityRpc {
  const request = createJsonRpcRequester(url, AuthorityProviderError, timeoutMs);
  return {
    blockNumber: () => ethBlockNumber(request),
    blockHash: (block) => ethBlockHash(request, block),
    logs(input) {
      return request<RpcLog[]>("eth_getLogs", [
        {
          address: input.address,
          fromBlock: toHexQuantity(input.fromBlock),
          toBlock: toHexQuantity(input.toBlock),
          topics: input.topics,
        },
      ]);
    },
  };
}
