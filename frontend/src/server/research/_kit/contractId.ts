/**
 * Shared Soroban contract-id checks for research workbenches.
 *
 * Workbenches keep their own request schemas; this helper only answers whether
 * a string is a C-prefixed Stellar contract address.
 */

import { StrKey } from "@stellar/stellar-sdk";

/** True when `value` is a valid Soroban contract id (C…). */
export function isValidContractId(value: string): boolean {
  return StrKey.isValidContract(value.trim());
}
