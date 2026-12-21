import { defineResearchError, type ResearchState } from "../_kit";

export type DiagnosisState = ResearchState;

export type TxFailureErrorCode = "invalid_request" | "invalid_xdr" | "not_found" | "response_too_large";

export const TxFailureDiagnosticsError = defineResearchError<TxFailureErrorCode>("TxFailureDiagnosticsError");
export type TxFailureDiagnosticsError = InstanceType<typeof TxFailureDiagnosticsError>;
