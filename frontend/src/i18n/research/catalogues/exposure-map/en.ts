/** Source catalogue for the shared exposure map workbench. */
export const en = {
  "page.title": "Shared exposure map",
  "page.description": "See which holdings depend on the same issuer, protocol or underlying asset.",
  "page.intro":
    "An allocation can look diversified while several positions depend on the same issuer, protocol or underlying asset. This map shows those shared dependencies and, just as clearly, the portion it could not resolve. A relationship exists only when it was declared with a stated source — a matching symbol is never treated as evidence of common ownership.",

  "status.loading": "Building the exposure map.",
  "status.failed": "Exposure map failed: {message}",
  "status.ready":
    "Exposure map ready. {groups} shared dependencies across {holdings} holdings. Coverage is {state}.",

  "state.idle":
    "No wallet is selected. Open this map from the wallet portfolio card to see which holdings share an issuer, protocol or underlying asset.",
  "state.loading": "Building the exposure map…",
  "error.title": "The exposure map could not be built.",
  "error.portfolio": "The portfolio could not be loaded for this wallet.",
  "error.network": "The analysis request could not be completed.",

  "subject.heading": {
    one: "{count} shared dependency on {network}",
    other: "{count} shared dependencies on {network}",
  },
  "subject.observedAt": "Observed at {time}",

  "kind.holding": "holding",
  "kind.issuer": "issuer",
  "kind.protocol": "protocol",
  "kind.underlying": "underlying",

  "provenance.issuer_disclosure": "issuer disclosure",
  "provenance.protocol_documentation": "protocol documentation",
  "provenance.onchain_metadata": "onchain metadata",
  "provenance.operator_declared": "operator declared",

  "coverageState.complete": "complete",
  "coverageState.partial": "partial",
  "coverageState.empty": "empty",

  "notDerivable": "Not derivable",

  "groups.heading": "Grouped exposure",
  "groups.empty":
    "No holding resolved to a declared issuer, protocol or underlying asset, so there is no shared exposure to report.",
  "groups.caption":
    "Grouped exposure. A holding belongs to every group it depends on, so these totals overlap and do not sum to the portfolio value.",
  "groups.group": "Group",
  "groups.kind": "Kind",
  "groups.holdings": "Holdings",
  "groups.exposure": "Exposure",
  "groups.shareOfKnownValue": "Share of known value",
  "groups.evidence": "Evidence",
  "groups.networkUnknown": "network unknown",
  "groups.lookThrough": "look-through {amount}",
  "groups.noEvidence": "None recorded",
  "groups.observedAt": "observed {time}",
  "groups.observedRange": "observed {earliest} – {latest}",
  "groups.noObservationTime": "no observation time recorded",

  "dependencies.heading": "Dependencies",
  "dependencies.viewLabel": "Dependency view",
  "dependencies.viewTable": "Table",
  "dependencies.viewDiagram": "Diagram",
  "dependencies.note":
    "The table is the canonical view and always remains available. The diagram is decorative and carries no information the table omits.",
  "dependencies.empty": "No relationship was declared for this portfolio, so there is no dependency to list.",
  "dependencies.caption":
    "Every declared relationship, including those excluded from attribution. This table carries the same information as the diagram above.",
  "dependencies.from": "From",
  "dependencies.dependsOn": "Depends on",
  "dependencies.kind": "Kind",
  "dependencies.provenance": "Provenance",
  "dependencies.attribution": "Attribution",

  "edgeStatus.applied": "Counted",
  "edgeStatus.dropped_cycle": "Cycle — not counted",
  "edgeStatus.dropped_depth": "Depth bound — not counted",
  "edgeStatus.dropped_duplicate": "Duplicate — counted once",

  "graph.empty": "There is no exposure graph to draw.",

  "coverage.heading": "Coverage",
  "coverage.knownValueBase": "Known value base",
  "coverage.holdings": "Holdings",
  "coverage.pricedUnpriced": "{priced} priced · {unpriced} unpriced",
  "coverage.unmappedValue": "Unmapped value",
  "coverage.unmappedAcross": {
    one: "{value} across {count} holding",
    other: "{value} across {count} holdings",
  },
  "coverage.edgesExcluded": "Edges excluded",
  "coverage.droppedFromCycles": "{dropped} ({cycles} from cycles)",
  "coverage.overlappingGroups": "Overlapping groups",
  "coverage.notPriced": "Not priced",
  "coverage.unresolved": "Unresolved holdings ({count})",
  "coverage.unmatchedDeclarations": "Declarations that were not applied ({count})",

  "unresolvedReason.no_declared_relationship": "No declared relationship",
  "unresolvedReason.unpriced": "No usable price",
  "unresolvedReason.both": "Unpriced and unmapped",
} as const;
