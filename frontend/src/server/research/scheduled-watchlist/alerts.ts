import { createHash } from "node:crypto";
import { createAlertObservation } from "@/server/storage";
import { evaluateAndPersistObservation, listEnabledRulesForEvaluation } from "@/server/observability/alertEngine";
import type { WatchlistEntry } from "@/server/types";
import type { ResearchMetric, ResearchRun } from "./model";

function metricValue(metric: ResearchMetric) {
  return [String(metric.value), metric.unit].filter(Boolean).join(" ");
}

export async function alertOnResearchFindings(entry: WatchlistEntry, run: ResearchRun) {
  const rules = (await listEnabledRulesForEvaluation(entry.walletAddress))
    .filter((rule) => rule.triggerType === "workbench_finding_changed");
  if (!rules.length) return;

  for (const check of run.checks) {
    if (check.status !== "completed") continue;
    for (const { key, before, after } of check.changes) {
      // A missing metric can be a coverage gap. Only compare two values that
      // the provider actually observed.
      if (!before || !after) continue;
      const selector = `${check.workbench}/${key}`;
      const matching = rules.filter((rule) =>
        rule.observationKey === check.workbench || rule.observationKey === selector);
      if (!matching.length) continue;

      const findingId = createHash("sha256")
        .update(JSON.stringify([entry.id, run.scannedAt, selector, before.value, before.unit, after.value, after.unit]))
        .digest("hex");
      const observation = await createAlertObservation({
        walletAddress: entry.walletAddress,
        triggerType: "workbench_finding_changed",
        observationKey: findingId,
        value: 1,
        direction: "high_is_bad",
        evidence: {
          runId: findingId,
          agent: "onchain",
          label: `${entry.symbol ?? "Watched asset"} · ${after.label}`,
          detail: `${metricValue(before)} → ${metricValue(after)}`,
          sourceLabels: [check.workbench],
          sourceSnapshotHash: `sha256:${findingId}`,
          meta: { selector, workbench: check.workbench },
        },
      });

      for (const rule of matching) await evaluateAndPersistObservation(observation, rule);
    }
  }
}
