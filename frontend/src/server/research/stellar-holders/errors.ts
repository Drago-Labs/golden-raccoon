/**
 * Typed failure codes and the analysis state union for holder distribution.
 *
 * Invalid input throws `HolderDistributionError`. A provider that cannot be
 * read does not throw: the report's `state` is `unavailable`, so the page can
 * say what is missing instead of inventing a distribution.
 */

import {
  RESEARCH_STATES_WITH_EMPTY,
  defineResearchError,
  type ResearchStateWithEmpty,
} from "../_kit";

export const ANALYSIS_STATES = RESEARCH_STATES_WITH_EMPTY;

export type AnalysisState = ResearchStateWithEmpty;

export const HOLDER_ERROR_CODES = [
  "invalid_json",
  "invalid_request",
  "invalid_asset",
  "unsupported_network",
  "payload_too_large",
  "provider_unavailable",
] as const;

export type HolderErrorCode = (typeof HOLDER_ERROR_CODES)[number];

export const HolderDistributionError = defineResearchError<HolderErrorCode>("HolderDistributionError");
export type HolderDistributionError = InstanceType<typeof HolderDistributionError>;
