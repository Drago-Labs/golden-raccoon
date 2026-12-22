/** Source catalogue for the evidence coverage explorer. */
export const en = {
  "page.title": "Evidence coverage explorer",
  "page.description": "See which claims have independent coverage and which rest on one source family.",
  "page.intro":
    "A report can hold connected, stale, missing and contradictory evidence at once. This explorer consolidates it into two questions: which claims have genuinely independent backing, and which apparent disagreements are actually provable. Repeating one source family is not corroboration, and a difference in units or observation windows is not a contradiction.",

  "status.loading": "Analysing evidence coverage.",
  "status.failed": "Analysis failed: {message}",
  "status.ready": "Analysis ready. {corroborated} of {total} claims corroborated. Coverage is {state}.",

  "state.idle":
    "No report is loaded. Open this explorer from a source snapshot list to see which claims have independent coverage and which rest on a single source family.",
  "state.loading": "Analysing evidence coverage…",
  "error.title": "The evidence could not be analysed.",
  "error.network": "The analysis request could not be completed.",

  "summary.report": "Report {id}",
  "summary.generatedAt": "Generated at {time}",
  "summary.coverage": "Coverage: {state}. {note}",
  "summary.redacted": {
    one: "{count} provider payload field was dropped before presentation. Provider payloads are denied wholesale, not filtered.",
    other: "{count} provider payload fields were dropped before presentation. Provider payloads are denied wholesale, not filtered.",
  },
  "coverageState.complete": "complete",
  "coverageState.partial": "partial",
  "coverageState.empty": "empty",

  "claims.heading": "Claims ({count})",
  "claims.empty": "This report carries no claims, so there is no coverage to assess.",
  "claims.caption":
    "Coverage per claim. Independent families, not observation count, decide whether a claim is corroborated.",
  "claims.claim": "Claim",
  "claims.independentFamilies": "Independent families",
  "claims.observations": "Observations",
  "claims.freshness": "Freshness",
  "claims.coverage": "Coverage",
  "claims.redundant": {
    one: "{count} repeat a counted family",
    other: "{count} repeats a counted family",
  },
  "claims.connectedUnavailable": "{connected} connected · {unavailable} unavailable",
  "claims.freshStale": "{fresh} fresh · {stale} stale",
  "claims.unknownAge": "{count} unknown age",
  "claimState.corroborated": "Corroborated",
  "claimState.single_family": "One source family",
  "claimState.incomparable": "Not comparable",
  "claimState.contradicted": "Contradicted",
  "claimState.uncovered": "Uncovered",

  "conflicts.heading": "Conflicts",
  "conflicts.empty":
    "No provable conflict was found. A conflict requires two structured values in the same unit, about the same asset, over overlapping windows.",
  "conflicts.contradiction": "Contradiction",
  "conflicts.declined": "Comparisons declined ({count})",
  "conflicts.declinedNote":
    "These pairs differ, but not in a way that proves disagreement. They are not counted as conflicts, and they do not count as agreement either.",
  "conflicts.noValue": "no value",
  "conflicts.freeText": "free text",
  "reason.comparable": "Comparable",
  "reason.different_identity": "Different asset",
  "reason.different_unit": "Different unit",
  "reason.disjoint_windows": "Different window",
  "reason.unstructured_value": "Not structured",
  "reason.missing_timestamp": "Cannot be placed in time",

  "families.heading": "Source families",
  "families.note":
    "Families are declared, never guessed from a name. Observations inside one family count once, however many there are.",
  "families.empty":
    "No source family was declared for this report. Every source is treated as standing alone, which neither borrows nor lends corroboration.",
  "families.members": {
    one: "{count} member",
    other: "{count} members",
  },
  "families.standingAlone": "Sources standing alone ({count})",
  "families.noFamily": "{source} — no family was declared for this source, so it is counted on its own.",

  "timeline.heading": "Freshness timeline",
  "timeline.empty": "This report carries no observations to place on a timeline.",
  "freshness.fresh": "fresh",
  "freshness.stale": "stale",
  "freshness.unknown": "Unknown age",
  "timeline.noTimestamp": "No timestamp reported",
  "timeline.age": "{seconds}s old",
} as const;
