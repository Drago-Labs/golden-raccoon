import { defineResearchError, type ResearchState } from "../_kit";

export type ErrorCode = "invalid_request" | "not_found" | "response_too_large" | "timeout";

export type SponsorshipState = ResearchState;

export const SponsorshipMapError = defineResearchError<ErrorCode>("SponsorshipMapError");
export type SponsorshipMapError = InstanceType<typeof SponsorshipMapError>;
