/**
 * Shared coverage-notice model for research workbenches.
 *
 * Coverage is either a structured `{ state, note }` or a plain string notice.
 * Domain copy stays in each workbench; helpers only pick and package it.
 */

import type { ResearchState, ResearchStateWithEmpty } from "./errors";

export type CoverageState = ResearchState;
export type CoverageStateWithEmpty = ResearchStateWithEmpty;

export type CoverageNotice = {
  state: CoverageState;
  note: string;
};

export type CoverageNoticeWithEmpty = {
  state: CoverageStateWithEmpty;
  note: string;
};

export type CoverageMessages = {
  complete: string;
  partial: string;
  unavailable: string;
};

/** Pick the notice string for a three-state report. */
export function coverageMessage(state: CoverageState, messages: CoverageMessages): string {
  return messages[state];
}

/** Package a structured coverage notice. */
export function buildCoverageNotice(state: CoverageState, note: string): CoverageNotice {
  return { state, note };
}

export function buildCoverageNoticeWithEmpty(
  state: CoverageStateWithEmpty,
  note: string,
): CoverageNoticeWithEmpty {
  return { state, note };
}
