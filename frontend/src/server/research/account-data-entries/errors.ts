import { defineResearchError, type ResearchState } from "../_kit";

export type EntryState = ResearchState;

export type DataEntryErrorCode = "invalid_request" | "not_found" | "response_too_large";

export const DataEntryError = defineResearchError<DataEntryErrorCode>("DataEntryError");
export type DataEntryError = InstanceType<typeof DataEntryError>;
