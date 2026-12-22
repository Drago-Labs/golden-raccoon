/** Source catalogue for the channel continuity inspector. */
export const en = {
  "page.title": "Channel continuity inspector",
  "page.description":
    "Inspect historical observations of project websites and social links, with redirects, domain churn and identity uncertainty preserved as evidence.",
  "page.intro":
    "Current social links cannot tell you when an official channel redirected, changed domain, or began pointing elsewhere. This inspector compares bounded historical observations from canonical token and issuer references, records redirects, handle changes, broken links and cross-links with timestamps, and keeps ambiguous or user-supplied claims labelled. A change is evidence, not proof of takeover.",
  "page.relatedSocial": "Social pattern workbench",

  "status.loading": "Inspecting channel continuity.",
  "status.failed": "Inspection failed: {message}",
  "status.ready": {
    one: "Continuity ready. {count} event from {analysable} analysable observations. Coverage is {state}.",
    other: "Continuity ready. {count} events from {analysable} analysable observations. Coverage is {state}.",
  },

  "state.idle":
    "No channel observations are loaded. Open this inspector from a social agent result, or POST bounded observations of project-declared websites and social handles to compare continuity over time.",
  "state.loading": "Inspecting channel continuity…",
  "error.title": "The channel observations could not be inspected.",
  "error.network": "The continuity request could not be completed.",

  "notice.evidence":
    "Everything below is observed evidence from the supplied channel snapshots. A link or handle change is not proof of takeover or fraud. Channels are never called official solely because they use a project ticker or visual branding. Ambiguous and user-supplied claims stay labelled. The social score is unchanged.",

  "findings.heading": "Findings ({count})",
  "findings.empty":
    "No continuity events were derived. That is not evidence that channels were stable outside this sample.",
  "findings.observed": "Observed evidence",
  "findings.insufficient": "Insufficient evidence",
  "limitation.label": "This does not establish:",

  "kind.redirect": "redirect",
  "kind.handle_change": "handle change",
  "kind.display_name_change": "display name change",
  "kind.domain_change": "domain change",
  "kind.broken_link": "broken link",
  "kind.cross_link_change": "cross link change",
  "kind.source_failure": "source failure",
  "kind.missing_archive": "missing archive",
  "kind.blocked_unsafe": "blocked unsafe",
  "kind.identity_uncertainty": "identity uncertainty",
  "kind.insufficient_evidence": "insufficient evidence",

  "timeline.heading": "Continuity timeline",
  "timeline.empty": "No continuity events were derived from the supplied observations.",
  "timeline.undated": "Undated",
  "timeline.focusLabel": "Focus an event (keyboard accessible)",
  "timeline.noFocus": "No event focused",
  "timeline.undatedOption": "undated",
  "timeline.focused": "Focused: {detail}",

  "crossLinks.heading": "Cross-link graph",
  "crossLinks.empty": "No cross-links were recorded on the supplied observations.",
  "crossLinks.caption":
    "Cross-links observed between channels. Targets are text only and are never fetched from this page.",
  "crossLinks.from": "From",
  "crossLinks.to": "To",
  "crossLinks.hostname": "Hostname",
  "crossLinks.firstSeen": "First seen",
  "crossLinks.count": "Count",
  "crossLinks.safety": "Safety",
  "crossLinks.noUrl": "(no url)",
  "crossLinks.blocked": "Blocked",
  "crossLinks.recorded": "Recorded",

  "subjects.heading": "Subjects kept separate",
  "subjects.caption": "Same-symbol tokens stay on distinct identity keys. Lookalike domains never merge subjects.",
  "subjects.subject": "Subject",
  "subjects.identityKey": "Identity key",
  "subjects.chain": "Chain",
  "subjects.symbol": "Symbol",

  "coverageState.complete": "complete",
  "coverageState.partial": "partial",
  "coverageState.insufficient": "insufficient",
  "coverageState.empty": "empty",
  "coverage.summary": "{analysable}/{total} analysable · {events} events",
  "coverage.empty": "No sources contributed observations.",
  "coverage.caption":
    "Source coverage, including failures and claim kinds. Canonical references stay distinct from ambiguous claims.",
  "coverage.source": "Source",
  "coverage.observations": "Obs",
  "coverage.subjects": "Subjects",
  "coverage.failed": "Failed",
  "coverage.missingArchive": "Missing archive",
  "coverage.blocked": "Blocked",
  "coverage.claimKinds": "Canonical / user / ambiguous",
} as const;
