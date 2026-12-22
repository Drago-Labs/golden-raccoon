/** Source catalogue for the peg deviation workspace. */
export const en = {
  "page.title": "Peg deviation workspace",
  "page.description": "Inspect observed peg deviations against a declared target and reference currency.",
  "page.intro":
    "Inspects observed deviations of a stable asset from <em>its own declared peg</em> — a reference currency and a target value, with a stated source. A stable-sounding symbol is not a declaration, and an asset without one is listed as undefined rather than measured against an assumed dollar. Observations are sparse by nature, so unobserved intervals are named rather than drawn over.",

  "status.loading": "Analysing peg observations.",
  "status.failed": "Analysis failed: {message}",
  "status.ready": "Analysis ready. {analysed} of {total} assets analysed. Coverage is {state}.",

  "state.idle":
    "No observation series is loaded. Open this workspace from the portfolio card to inspect peg deviations over a bounded window.",
  "state.loading": "Analysing peg observations…",
  "error.title": "The observations could not be analysed.",
  "error.network": "The analysis request could not be completed.",

  "reportCoverageState.complete": "complete",
  "reportCoverageState.partial": "partial",
  "reportCoverageState.empty": "empty",

  "coverageState.complete": "complete",
  "coverageState.partial": "partial",
  "coverageState.unavailable": "unavailable",

  "notDerivable": "Not derivable",
  "notObserved": "Not observed",
  "bps": "{bps} bps",

  "declaration.heading": "Declare a peg",

  "form.network": "Network",
  "form.networkPlaceholder": "stellar-pubnet",
  "form.symbol": "Symbol",
  "form.symbolPlaceholder": "EURC",
  "form.issuer": "Issuer or contract (optional)",
  "form.referenceCurrency": "Reference currency",
  "form.referenceCurrencyPlaceholder": "EUR",
  "form.targetValue": "Target value per unit",
  "form.provenance": "Where this target comes from",
  "form.submit": "Declare peg and analyse",
  "form.submitting": "Analysing…",
  "form.hint":
    "A stable-sounding symbol is not a declaration. An asset with no declared peg is listed as undefined rather than measured against an assumed one-dollar target.",
  "form.errorIdentity": "Network and symbol are both required to identify the asset.",
  "form.errorReferenceCurrency": "A reference currency is required. This feature does not assume US dollars.",
  "form.errorTargetValue": "A target value is required, as a non-negative decimal. It is not assumed to be 1.",

  "provenance.issuer_disclosure": "Issuer disclosure",
  "provenance.prospectus": "Prospectus",
  "provenance.protocol_documentation": "Protocol documentation",
  "provenance.operator_declared": "Operator declared",

  "assets.heading": "Assets",
  "assets.label": "Asset",
  "assets.target": "Target {target} {currency}",

  "definition.heading": "{symbol} · target {target} {currency}",
  "definition.summary": "Window {start} to {end} · threshold {threshold} bps · worst observed {worst}",
  "definition.worstNotDerivable": "not derivable",

  "chart.heading": "Deviation over time",
  "chart.note": "Decorative. Lines break across unobserved intervals; every value appears in the tables below.",
  "chart.empty":
    "No observation in this window could be converted into the reference currency, so there is no deviation to plot.",
  "chart.thresholdAbove": "+{bps} bps",
  "chart.thresholdBelow": "-{bps} bps",

  "episodes.heading": "Threshold episodes",
  "episodes.empty":
    "No observation in this window reached {bps} basis points from the declared target. That is not a guarantee the peg held during unobserved intervals.",
  "episodes.caption":
    "Episodes where an observation sat at or beyond {bps} bps from target. Boundaries are observed points, never interpolated.",
  "episodes.started": "Started",
  "episodes.recovered": "Recovered",
  "episodes.observedDuration": "Observed duration",
  "episodes.peak": "Peak",
  "episodes.confidence": "Confidence",
  "episodes.directionAndCount": {
    one: "{direction} · {count} observation",
    other: "{direction} · {count} observations",
  },
  "episodes.durationHoursMinutes": "{hours}h {minutes}m",
  "episodes.durationMinutes": "{minutes}m",
  "episodes.lowerBound": "lower bound",
  "episodes.recoveryUnobserved": "Recovery unobserved",
  "episodes.spansGap": "Spans a gap",
  "episodes.fullyObserved": "Fully observed",

  "direction.above_target": "Above target",
  "direction.below_target": "Below target",

  "observations.heading": "Observations",
  "observations.caption": "Every observation in the window, including those that could not be converted.",
  "observations.observedAt": "Observed at",
  "observations.rawPrice": "Raw price",
  "observations.inCurrency": "In {currency}",
  "observations.deviation": "Deviation",
  "observations.source": "Source",
  "observations.stale": "stale",
  "observations.notConvertible": "Not convertible",

  "coverage.heading": "Observation coverage",
  "coverage.observations": "Observations",
  "coverage.convertedOf": "{converted} converted of {total}",
  "coverage.staleDuplicate": "Stale / duplicate timestamps",
  "coverage.gaps": "Gaps",
  "coverage.gapsWithLongest": "{count} · longest {seconds}s",
  "coverage.windowObserved": "Window observed",
  "coverage.unobservedIntervals": "Unobserved intervals ({count})",
  "coverage.undefinedAssets": "Assets with no declared peg ({count})",
} as const;
