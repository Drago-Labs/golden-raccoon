import { defineResearchError } from "../_kit";

export type LendingHealthState = "idle" | "loading" | "ready" | "error";

export type LendingHealthErrorCode = "provider_unavailable" | "unsupported_market";

export const LendingHealthError = defineResearchError<LendingHealthErrorCode>("LendingHealthError");
export type LendingHealthError = InstanceType<typeof LendingHealthError>;
