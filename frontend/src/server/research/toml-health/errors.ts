import { defineResearchError, type ResearchState } from "../_kit";

export type TomlHealthState = ResearchState;

export type TomlHealthErrorCode = "invalid_request" | "domain_unreachable" | "response_too_large";

export const TomlHealthError = defineResearchError<TomlHealthErrorCode>("TomlHealthError");
export type TomlHealthError = InstanceType<typeof TomlHealthError>;
