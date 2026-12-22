import { decodeAbiParameters, encodeFunctionData, parseAbiParameters, type Hex } from "viem";
import { RPC_TIMEOUT_MS } from "./limits";
import {
  createJsonRpcRequester,
  defineEvmRpcError,
  ethBlockNumber,
  ethCallOrNull,
} from "../_kit";

export const MerkleRpcError = defineEvmRpcError("MerkleRpcError");
export type MerkleRpcError = InstanceType<typeof MerkleRpcError>;

export interface MerkleRpc {
  blockNumber(): Promise<bigint>;
  /** Returns `null` on revert/unsupported-method (evidence, not failure); rethrows on provider/rate-limit errors. */
  call(to: string, data: string, block: bigint): Promise<string | null>;
}

export function createHttpMerkleRpc(url: string, timeoutMs = RPC_TIMEOUT_MS): MerkleRpc {
  const request = createJsonRpcRequester(url, MerkleRpcError, timeoutMs);
  return {
    blockNumber: () => ethBlockNumber(request),
    call: (to, data, block) => ethCallOrNull(request, to, data, block),
  };
}

const merkleRootAbi = [{ type: "function", name: "merkleRoot", stateMutability: "view", inputs: [], outputs: [{ type: "bytes32" }] }] as const;
const tokenAbi = [{ type: "function", name: "token", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] }] as const;
const isClaimedAbi = [
  { type: "function", name: "isClaimed", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [{ type: "bool" }] },
] as const;

export async function readMerkleRoot(rpc: MerkleRpc, distributor: string, block: bigint): Promise<Hex | null> {
  const data = encodeFunctionData({ abi: merkleRootAbi, functionName: "merkleRoot", args: [] });
  const raw = await rpc.call(distributor, data, block);
  if (!raw) return null;
  try {
    return decodeAbiParameters(parseAbiParameters("bytes32"), raw as Hex)[0];
  } catch {
    return null;
  }
}

export async function readToken(rpc: MerkleRpc, distributor: string, block: bigint): Promise<string | null> {
  const data = encodeFunctionData({ abi: tokenAbi, functionName: "token", args: [] });
  const raw = await rpc.call(distributor, data, block);
  if (!raw) return null;
  try {
    return decodeAbiParameters(parseAbiParameters("address"), raw as Hex)[0];
  } catch {
    return null;
  }
}

export async function readIsClaimed(rpc: MerkleRpc, distributor: string, index: bigint, block: bigint): Promise<boolean | null> {
  const data = encodeFunctionData({ abi: isClaimedAbi, functionName: "isClaimed", args: [index] });
  const raw = await rpc.call(distributor, data, block);
  if (!raw) return null;
  try {
    return decodeAbiParameters(parseAbiParameters("bool"), raw as Hex)[0];
  } catch {
    return null;
  }
}
