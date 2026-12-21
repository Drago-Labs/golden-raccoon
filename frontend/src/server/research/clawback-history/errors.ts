import { defineResearchError, type ResearchState } from "../_kit";

export type ClawbackHistoryState = ResearchState;

export type ClawbackHistoryErrorCode = "invalid_request" | "asset_not_found" | "response_too_large";

export const ClawbackHistoryError = defineResearchError<ClawbackHistoryErrorCode>("ClawbackHistoryError");
export type ClawbackHistoryError = InstanceType<typeof ClawbackHistoryError>;
