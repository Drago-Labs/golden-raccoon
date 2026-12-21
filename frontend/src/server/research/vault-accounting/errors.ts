/**
 * Typed error and state union for the vault-accounting feature. Kept
 * separate from `vaultReader.ts` so every module that needs to report a
 * failure (not just the RPC layer) shares one vocabulary.
 */

import { defineEvmFeatureError, type ResearchState } from "../_kit";

export type VaultAccountingErrorKind =
  | "invalid_request"
  | "unsupported_network"
  | "provider_unavailable"
  | "rate_limited";

export const VaultAccountingError = defineEvmFeatureError<VaultAccountingErrorKind>("VaultAccountingError");
export type VaultAccountingError = InstanceType<typeof VaultAccountingError>;

/**
 * - `complete`: every read this request asked for succeeded.
 * - `partial`: the vault responded, but some reads failed, were
 *   non-conforming, or a sample window was truncated.
 * - `unavailable`: the provider could not be reached at all.
 */
export type VaultAccountingState = ResearchState;
