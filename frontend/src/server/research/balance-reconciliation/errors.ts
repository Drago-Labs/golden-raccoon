import { defineResearchError, type ResearchState } from "../_kit";

export type ReconciliationState = ResearchState;

export type BalanceErrorCode = "invalid_request" | "not_found" | "response_too_large";

export const BalanceReconciliationError = defineResearchError<BalanceErrorCode>("BalanceReconciliationError");
export type BalanceReconciliationError = InstanceType<typeof BalanceReconciliationError>;
