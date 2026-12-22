/** Source catalogue for the story lineage panel. */
export const en = {
  "page.title": "Story lineage",
  "page.description": "See which news reports are independent and which are copies of one another.",
  "page.intro":
    "One wire story republished across ten domains looks like ten confirmations. This view separates independent reporting from copies of it, records the reason behind every grouping decision, and keeps uncertainty where the evidence is thin. It adds structure over evidence the news agent already produced — it changes no score and offers no confirmation guarantee.",

  "status.loading": "Analysing story lineage.",
  "status.failed": "Analysis failed: {message}",
  "status.ready": {
    one: "Lineage ready. {count} story across {articles} articles. Coverage is {state}.",
    other: "Lineage ready. {count} stories across {articles} articles. Coverage is {state}.",
  },

  "state.idle":
    "No article evidence is loaded. Open this panel from a news agent result to see which reports are independent and which are copies of one another.",
  "state.loading": "Analysing story lineage…",
  "error.title": "The article evidence could not be analysed.",
  "error.network": "The analysis request could not be completed.",

  "summary.heading": "{stories} from {articles}",
  "count.stories": {
    one: "{count} story",
    other: "{count} stories",
  },
  "count.articles": {
    one: "{count} article",
    other: "{count} articles",
  },
  "count.independentOutlets": {
    one: "{count} independent outlet",
    other: "{count} independent outlets",
  },
  "count.copies": {
    one: "{count} copy",
    other: "{count} copies",
  },
  "count.unknown": "{count} unknown",
  "summary.observedAt": "Observed at {time}",
  "summary.coverage": "Coverage: {state}. {note}",
  "summary.scoreUnchanged":
    "This view adds inspectable lineage over evidence the news agent already produced. It does not change any news score, and it is not a confirmation guarantee.",
  "coverageState.complete": "complete",
  "coverageState.partial": "partial",
  "coverageState.empty": "empty",

  "clusters.heading": "Story lineages",
  "clusters.hint": "Select a lineage to see each member and the reason it was placed there.",
  "clusters.empty": "No article evidence was supplied, so there is no lineage to show.",
  "clusters.unknownRole": "unknown",
  "clusters.unknownOutlet": "unknown outlet",
  "clusters.similarity": "similarity {value}",
  "clusters.providerId": "provider id {id}",

  "clusterState.corroborated": "Independently corroborated",
  "clusterState.single_outlet": "One outlet",
  "clusterState.syndication_only": "Syndication only",
  "clusterState.indeterminate": "Indeterminate",

  "reason.same_canonical_url": "Same canonical URL",
  "reason.declared_syndication": "Declared syndication",
  "reason.exact_text_match": "Identical text",
  "reason.near_duplicate_text": "Near-duplicate text",
  "reason.distinct_reporting": "Distinct reporting",
  "reason.insufficient_text": "Too little text",

  "role.independent": "independent",
  "role.syndicated_copy": "syndicated copy",
  "role.same_outlet_repeat": "same outlet repeat",
  "role.unknown_provenance": "unknown provenance",

  "corroboration.heading": "Independent reporting",
  "corroboration.empty": "There is no lineage to assess for independent reporting.",
  "corroboration.caption":
    "Independent reporting per lineage. A copy never raises the independent count, and unknown provenance is never assumed independent.",
  "corroboration.story": "Story",
  "corroboration.articles": "Articles",
  "corroboration.independentOutlets": "Independent outlets",
  "corroboration.unknownProvenance": "Unknown provenance",
  "corroboration.assessment": "Assessment",
  "corroborationState.corroborated": "Corroborated",
  "corroborationState.single_outlet": "One outlet",
  "corroborationState.syndication_only": "Syndication only",
  "corroborationState.indeterminate": "Indeterminate",

  "timeline.heading": "Claim chronology",
  "timeline.empty": "There is no article evidence to place on a chronology.",
  "timelineKind.event": "Event time",
  "timelineKind.publication": "Publication time",
  "timelineKind.unknown": "Not placeable",
  "timeline.noTimestamp": "No usable timestamp",
  "timeline.correction": "Correction",

  "evidence.heading": "Article evidence",
  "evidence.empty": "No article evidence to show.",
  "evidence.caption": "Original evidence, retained verbatim. URLs are shown as text rather than links.",
  "evidence.article": "Article",
  "evidence.outlet": "Outlet",
  "evidence.role": "Role",
  "evidence.language": "Language",
  "evidence.references": "References",
  "evidence.attributesTo": "attributes to {source}",
  "evidence.undeclared": "undeclared",
  "evidence.tokens": "{count} tokens",
  "evidence.provider": "provider {id}",
  "evidence.noUrl": "No usable web URL",
  "evidence.corrects": "corrects {id}",
} as const;
