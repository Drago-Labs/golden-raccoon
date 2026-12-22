import type { WatchlistEntry } from "@/server/types";
import { classicAssetFor } from "../token-comparison/assetInput";
import { openWindow } from "../token-comparison/window";
import { createHorizonLedgerClock } from "../token-comparison/ledgerClock";
import { createProductionWorkbenches } from "../token-comparison/workbenches";
import {
  compareResearch, RESEARCH_BATCH_LIMIT, RESEARCH_HISTORY_LIMIT, RESEARCH_INTERVAL_MS, RESEARCH_LEASE_MS,
  type ResearchCheck, type ResearchMetric, type ResearchRun,
} from "./model";
import { alertOnResearchFindings } from "./alerts";
import { claimResearch, finishResearch } from "./store";

export function scheduledClassicAsset(entry: Pick<WatchlistEntry, "chain" | "network" | "symbol" | "issuer">) {
  if (!entry.chain.toLowerCase().startsWith("stellar") || !entry.symbol || !entry.issuer) return null;
  return classicAssetFor({ query: `${entry.symbol}:${entry.issuer}`, chain: entry.network ?? entry.chain });
}

const defaults = {
  claim: claimResearch,
  finish: finishResearch,
  readers: createProductionWorkbenches(),
  ledgerClock: createHorizonLedgerClock(),
  pace: () => new Promise<void>((resolve) => setTimeout(resolve, 250)),
};

export async function runScheduledResearch(clock = new Date(), deps: typeof defaults & { alert?: typeof alertOnResearchFindings } = { ...defaults, alert: alertOnResearchFindings }) {
  const now = clock.toISOString();
  const lease = new Date(clock.getTime() + RESEARCH_LEASE_MS).toISOString();
  // Anchor the next date to the UTC day so daily cron jitter does not skip a run.
  const next = new Date(Date.UTC(clock.getUTCFullYear(), clock.getUTCMonth(), clock.getUTCDate()) +
    RESEARCH_INTERVAL_MS).toISOString();
  const entries = await deps.claim(now, lease, RESEARCH_BATCH_LIMIT);
  let completed = 0;

  for (const entry of entries) {
    const asset = scheduledClassicAsset(entry);
    const history = entry.researchHistory ?? [];
    const checks: ResearchCheck[] = [];

    for (const workbench of entry.researchWorkbenches ?? []) {
      if (!asset) {
        checks.push({ workbench, status: "unavailable", code: "unsupported_asset" });
        continue;
      }

      await deps.pace();
      try {
        const ledger = deps.readers[workbench].basis === "ledger_range"
          ? { anchor: await deps.ledgerClock(asset.network), lookback: 300 }
          : { anchor: null, detail: "Point-in-time workbench" };
        const window = openWindow(clock, 86_400, ledger);
        const result = await deps.readers[workbench].read(asset, window);
        if (result.status === "unavailable") {
          checks.push({ workbench, status: "unavailable", code: result.code });
          continue;
        }
        const metrics: Record<string, ResearchMetric> = {};
        for (const item of result.items) {
          if (!item.coverageGap) {
            metrics[item.key] = { label: item.label, unit: item.unit, value: item.value.value };
          }
        }
        const previous = history.flatMap((run) => run.checks)
          .find((check) => check.workbench === workbench && check.status === "completed");
        checks.push({
          workbench, status: "completed", metrics,
          changes: compareResearch(previous?.status === "completed" ? previous.metrics : undefined, metrics),
        });
      } catch {
        checks.push({ workbench, status: "unavailable", code: "provider_error" });
      }
    }

    const run: ResearchRun = { scannedAt: now, checks };
    if (await deps.finish(entry.id, lease, next, [run, ...history].slice(0, RESEARCH_HISTORY_LIMIT))) {
      completed += 1;
      await deps.alert?.(entry, run);
    }
  }

  return { claimed: entries.length, completed };
}
