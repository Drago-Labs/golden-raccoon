/**
 * Typed failures and the evaluation state union for transaction preconditions.
 * Callers branch on `code` or `state` instead of parsing message text.
 */

import { defineResearchError, type ResearchState } from "../_kit";

export type EvaluationState = ResearchState;

export type TxPreconditionsErrorCode =
  | "invalid_request"
  | "invalid_json"
  | "invalid_xdr"
  | "payload_too_large"
  | "response_too_large"
  | "provider_unavailable";

export const TxPreconditionsError = defineResearchError<TxPreconditionsErrorCode>("TxPreconditionsError");
export type TxPreconditionsError = InstanceType<typeof TxPreconditionsError>;
