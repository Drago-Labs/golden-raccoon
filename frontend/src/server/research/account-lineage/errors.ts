import { defineResearchError } from "../_kit";

export type AccountLineageErrorCode = string;

export const AccountLineageError = defineResearchError<AccountLineageErrorCode>("AccountLineageError");
export type AccountLineageError = InstanceType<typeof AccountLineageError>;
