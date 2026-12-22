/**
 * Typed error and state union for the merkle-claims feature. Kept separate
 * so every module that can fail (not just the RPC layer) shares one
 * vocabulary.
 */

import { defineEvmFeatureError, type ResearchState } from "../_kit";

export type MerkleClaimsErrorKind =
  | "invalid_request"
  | "unsupported_network"
  | "provider_unavailable"
  | "rate_limited";

export const MerkleClaimsError = defineEvmFeatureError<MerkleClaimsErrorKind>("MerkleClaimsError");
export type MerkleClaimsError = InstanceType<typeof MerkleClaimsError>;

/**
 * - `complete`: the on-chain root was read, the tree loaded, and the
 *   target claim's proof was checked against the on-chain root.
 * - `partial`: the chain responded, but the tree could not be loaded or
 *   did not contain the target address.
 * - `unavailable`: the chain provider could not be reached at all.
 */
export type MerkleClaimsState = ResearchState;
