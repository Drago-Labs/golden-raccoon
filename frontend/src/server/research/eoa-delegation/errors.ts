import { defineResearchError } from "../_kit";

export type DelegationState = "idle" | "loading" | "ready" | "error";

export type DelegationInspectionErrorCode = "provider_unavailable" | "invalid_input";

export const DelegationInspectionError = defineResearchError<DelegationInspectionErrorCode>(
  "DelegationInspectionError",
);
export type DelegationInspectionError = InstanceType<typeof DelegationInspectionError>;
