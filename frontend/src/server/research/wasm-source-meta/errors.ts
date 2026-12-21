import { defineResearchError, type ResearchState } from "../_kit";

export type ErrorCode =
  | "invalid_request"
  | "invalid_contract"
  | "not_found"
  | "response_too_large"
  | "timeout"
  | "provider_unavailable";

export type ReportState = ResearchState;

export type ComparisonStatus = "agreement" | "conflict" | "absent";

export const WasmSourceMetaError = defineResearchError<ErrorCode>("WasmSourceMetaError");
export type WasmSourceMetaError = InstanceType<typeof WasmSourceMetaError>;
