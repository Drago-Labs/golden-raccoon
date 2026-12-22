import { RPC_TIMEOUT_MS } from "./limits";
import {
  createJsonRpcRequester,
  decodeAddress,
  decodeUint,
  defineEvmRpcError,
  encodeAddressArg,
  encodeUint256Arg,
  ethBlockHash,
  ethBlockNumber,
  ethCallOrNull,
} from "../_kit";

export const VaultRpcError = defineEvmRpcError("VaultRpcError");
export type VaultRpcError = InstanceType<typeof VaultRpcError>;

export interface VaultRpc {
  blockNumber(): Promise<bigint>;
  blockHash(block: bigint): Promise<string | null>;
  /** Returns `null` on revert/unsupported-method (evidence, not failure); rethrows on provider/rate-limit errors. */
  call(to: string, data: string, block: bigint): Promise<string | null>;
}

export function createHttpVaultRpc(url: string, timeoutMs = RPC_TIMEOUT_MS): VaultRpc {
  const request = createJsonRpcRequester(url, VaultRpcError, timeoutMs);
  return {
    blockNumber: () => ethBlockNumber(request),
    blockHash: (block) => ethBlockHash(request, block),
    call: (to, data, block) => ethCallOrNull(request, to, data, block),
  };
}

/** Hand-picked 4-byte selectors (keccak256 of the signature), verified against viem's `toFunctionSelector`. */
export const SELECTORS = {
  asset: "0x38d52e0f",
  totalAssets: "0x01e1d114",
  totalSupply: "0x18160ddd",
  convertToAssets: "0x07a2d13a",
  previewDeposit: "0xef8b30f7",
  previewRedeem: "0x4cdad506",
  balanceOf: "0x70a08231",
} as const;

export { encodeUint256Arg, encodeAddressArg, decodeAddress, decodeUint };

export type VaultCoreReads = {
  asset: string | null;
  totalAssets: bigint | null;
  totalSupply: bigint | null;
};

/** Reads `asset()`, `totalAssets()`, and `totalSupply()` at `block`. */
export async function readVaultCore(rpc: VaultRpc, vault: string, block: bigint): Promise<VaultCoreReads> {
  const [assetRaw, totalAssetsRaw, totalSupplyRaw] = await Promise.all([
    rpc.call(vault, SELECTORS.asset, block),
    rpc.call(vault, SELECTORS.totalAssets, block),
    rpc.call(vault, SELECTORS.totalSupply, block),
  ]);
  return {
    asset: decodeAddress(assetRaw),
    totalAssets: decodeUint(totalAssetsRaw),
    totalSupply: decodeUint(totalSupplyRaw),
  };
}

export async function readConvertToAssets(rpc: VaultRpc, vault: string, shares: bigint, block: bigint): Promise<bigint | null> {
  const raw = await rpc.call(vault, SELECTORS.convertToAssets + encodeUint256Arg(shares), block);
  return decodeUint(raw);
}

export async function readPreviewDeposit(rpc: VaultRpc, vault: string, assets: bigint, block: bigint): Promise<bigint | null> {
  const raw = await rpc.call(vault, SELECTORS.previewDeposit + encodeUint256Arg(assets), block);
  return decodeUint(raw);
}

export async function readPreviewRedeem(rpc: VaultRpc, vault: string, shares: bigint, block: bigint): Promise<bigint | null> {
  const raw = await rpc.call(vault, SELECTORS.previewRedeem + encodeUint256Arg(shares), block);
  return decodeUint(raw);
}

export async function readErc20Balance(rpc: VaultRpc, token: string, holder: string, block: bigint): Promise<bigint | null> {
  const raw = await rpc.call(token, SELECTORS.balanceOf + encodeAddressArg(holder), block);
  return decodeUint(raw);
}
