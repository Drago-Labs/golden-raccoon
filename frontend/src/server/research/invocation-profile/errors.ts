import { defineResearchError, type ResearchState } from "../_kit";

export type ErrorCode =
  | "invalid_request"
  | "invalid_contract"
  | "not_found"
  | "response_too_large"
  | "timeout"
  | "provider_unavailable";

/** Feature readiness for a profiled contract window. */
export type InvocationProfileState = ResearchState;

export const InvocationProfileError = defineResearchError<ErrorCode>("InvocationProfileError");
export type InvocationProfileError = InstanceType<typeof InvocationProfileError>;
