/** Source catalogue for the social pattern workbench. */
export const en = {
  "page.title": "Social pattern workbench",
  "page.description":
    "Inspect whether a social spike is repeated messages from a small group, with published thresholds.",
  "page.intro":
    "An aggregate social signal cannot tell you whether a spike is a hundred people reacting or four accounts posting the same sentence twenty-five times. This workbench measures repetition, synchronization and participation concentration in observations you supply, publishes the threshold behind every flag, and states plainly what each measurement does not establish. It never calls an account a bot, never identifies anyone, and changes no social score.",

  "status.loading": "Analysing observation patterns.",
  "status.failed": "Analysis failed: {message}",
  "status.ready": {
    one: "Analysis ready. {count} finding from {analysed} analysable observations. Coverage is {state}.",
    other: "Analysis ready. {count} findings from {analysed} analysable observations. Coverage is {state}.",
  },

  "state.idle":
    "No observations are loaded. Open this workbench from a social agent result to inspect whether a spike consists of repeated messages from a small group.",
  "state.loading": "Analysing observation patterns…",
  "error.title": "The observations could not be analysed.",
  "error.network": "The analysis request could not be completed.",

  "notice.measurement":
    "Everything below is a measurement of the supplied observations. It does not establish automation, a shared operator, or intent, and no account is described as a bot. The social score and recommendation are unchanged.",

  "findings.heading": "Findings ({count})",
  "findings.empty":
    "No measurement crossed a published threshold. That is not evidence that nothing happened outside this sample.",
  "findings.measured": "Measured",
  "findings.insufficient": "Insufficient evidence",
  "findings.threshold": "Threshold:",
  "findings.limitation": "This does not establish:",
  "findings.supporting": {
    one: "{count} supporting observation",
    other: "{count} supporting observations",
  },
  "kind.repeated_text": "repeated text",
  "kind.synchronized_burst": "synchronized burst",
  "kind.participation_concentration": "participation concentration",

  "clusters.heading": "Repeated messages",
  "clusters.empty":
    "No group of messages met the repetition threshold. Many accounts describing the same event in their own words is what an organic conversation looks like.",
  "matchKind.identical_text": "Identical text",
  "matchKind.near_identical_text": "Near-identical text",
  "clusters.messages": "{count} messages",
  "clusters.distinctAuthors": {
    one: "{count} distinct author",
    other: "{count} distinct authors",
  },
  "clusters.span": "{seconds}s span",
  "clusters.unknownAuthor": "unknown",
  "clusters.noTimestamp": "no timestamp",

  "timeline.heading": "Activity over time",
  "timeline.empty": "No observation carried a readable timestamp, so there is no timeline to show.",
  "timeline.caption": "Observation volume in {seconds}-second windows, compared against the median window.",
  "timeline.windowStarts": "Window starts",
  "timeline.observations": "Observations",
  "timeline.distinctAuthors": "Distinct authors",
  "timeline.vsMedian": "vs median",
  "timeline.flagged": "Flagged",
  "timeline.notDerivable": "Not derivable",
  "timeline.multiple": "{value}x",
  "timeline.aboveThreshold": "Above threshold",

  "participation.heading": "Participation",
  "participation.empty": "No analysable observation carried an author key.",
  "participation.caption":
    "Messages per author account. Keys are opaque values supplied with the observations; no account is identified or characterised.",
  "participation.authorKey": "Author key",
  "participation.messages": "Messages",
  "participation.share": "Share",
  "participation.repeatClusters": "Repeat clusters",
  "participation.activeBetween": "Active between",
  "participation.noTimestamps": "No readable timestamps",

  "sampling.heading": "Sampling limits",
  "coverageState.complete": "complete",
  "coverageState.partial": "partial",
  "coverageState.insufficient": "insufficient",
  "coverageState.empty": "empty",
  "sampling.analysed": "Observations analysed",
  "sampling.analysedOf": "{analysed} of {total}",
  "sampling.distinctAuthors": "Distinct author accounts",
  "sampling.excludedUndated": "Excluded / undated",
  "sampling.declaredExhaustive": "Sample declared exhaustive",
  "sampling.yes": "Yes",
  "sampling.no": "No",
} as const;
