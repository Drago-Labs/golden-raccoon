import { defineResearchError, type ResearchState } from "../_kit";

export type PoolHistoryState = ResearchState | "unsupported";

export type PoolHistoryErrorCode = "invalid_request" | "not_found" | "response_too_large" | "timeout";

export const PoolHistoryError = defineResearchError<PoolHistoryErrorCode>("PoolHistoryError");
export type PoolHistoryError = InstanceType<typeof PoolHistoryError>;
