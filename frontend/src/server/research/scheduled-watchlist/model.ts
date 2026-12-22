import { z } from "zod";

export const scheduledWorkbenches = ["stellar-holders", "issuance-ledger"] as const;
export type ScheduledWorkbench = typeof scheduledWorkbenches[number];

export const researchSelectionSchema = z.array(z.enum(scheduledWorkbenches)).max(scheduledWorkbenches.length)
  .transform((selection) => [...new Set(selection)]);

export type ResearchMetric = { label: string; value: string | number | boolean; unit: string | null };
export type ResearchChange = { key: string; before: ResearchMetric | null; after: ResearchMetric | null };
export type ResearchCheck =
  | { workbench: ScheduledWorkbench; status: "completed"; metrics: Record<string, ResearchMetric>; changes: ResearchChange[] }
  | { workbench: ScheduledWorkbench; status: "unavailable"; code: string };

export type ResearchRun = { scannedAt: string; checks: ResearchCheck[] };
export const RESEARCH_INTERVAL_MS = 86_400_000;
export const RESEARCH_HISTORY_LIMIT = 14;
export const RESEARCH_BATCH_LIMIT = 6;
export const RESEARCH_LEASE_MS = 600_000;

export function compareResearch(
  previous: Record<string, ResearchMetric> | undefined,
  current: Record<string, ResearchMetric>,
): ResearchChange[] {
  if (!previous) return [];
  const keys = new Set([...Object.keys(previous), ...Object.keys(current)]);
  return [...keys].sort().flatMap((key) => {
    const before = previous[key] ?? null;
    const after = current[key] ?? null;
    return before?.value === after?.value && before?.unit === after?.unit ? [] : [{ key, before, after }];
  });
}

export const findingSelectors: Record<ScheduledWorkbench, ReadonlyArray<{ id: string; label: string }>> = {
  "stellar-holders": [
    { id: "holders.issued_supply", label: "Issued supply" },
    { id: "holders.coverage", label: "Holder coverage" },
    { id: "holders.holder_accounts", label: "Holder accounts" },
    { id: "holders.top1_share", label: "Top holder share" },
    { id: "holders.top10_share", label: "Top 10 holder share" },
  ],
  "issuance-ledger": [
    { id: "issuance.mint_operations", label: "Mint operations" },
    { id: "issuance.burn_operations", label: "Burn operations" },
    { id: "issuance.net_issued", label: "Net issued supply" },
  ],
};

export function isFindingSelector(value: string | undefined) {
  return scheduledWorkbenches.some((workbench) => value === workbench ||
    findingSelectors[workbench].some(({ id }) => value === `${workbench}/${id}`));
}
