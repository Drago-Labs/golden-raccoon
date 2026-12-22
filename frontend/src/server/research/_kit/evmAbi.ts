/**
 * Shared ABI word encode/decode helpers for EVM research workbenches.
 *
 * Domain selectors and feature-specific decoders stay local. These helpers
 * only handle the common 32-byte ABI word shapes used across multiple readers.
 */

/** Encode a bigint as a JSON-RPC quantity (`0x…`). */
export function toHexQuantity(value: bigint): string {
  return `0x${value.toString(16)}`;
}

/** Left-pad an address into a 32-byte ABI argument (no `0x` prefix on the word). */
export function encodeAddressArg(address: string): string {
  return address.toLowerCase().replace(/^0x/, "").padStart(64, "0");
}

/** Left-pad a non-negative uint256 into a 32-byte ABI argument. */
export function encodeUint256Arg(value: bigint): string {
  if (value < 0n) throw new RangeError("uint256 argument must be non-negative");
  return value.toString(16).padStart(64, "0");
}

/** Decode a 32-byte ABI word as an address, or `null` when the word is missing. */
export function decodeAddress(word: string | null): string | null {
  if (!word) return null;
  const hexValue = word.replace(/^0x/, "").slice(-40);
  return `0x${hexValue}`;
}

/** Decode a 32-byte ABI word as a uint, or `null` when the word is missing/invalid. */
export function decodeUint(word: string | null): bigint | null {
  if (!word) return null;
  try {
    return BigInt(word);
  } catch {
    return null;
  }
}
