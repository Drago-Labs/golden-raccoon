import { defineResearchError } from "../_kit";

export type FlashTraceState = "idle" | "loading" | "ready" | "error";

export type FlashTraceErrorCode = "provider_unavailable" | "range_too_large" | "invalid_input";

export const FlashTraceError = defineResearchError<FlashTraceErrorCode>("FlashTraceError");
export type FlashTraceError = InstanceType<typeof FlashTraceError>;
