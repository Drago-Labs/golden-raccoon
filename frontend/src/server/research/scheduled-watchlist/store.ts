import { ensureStorageReady, getWatchlistEntry, listWatchlistEntries } from "@/server/storage";
import { getPostgresStorageAdapter } from "@/server/storage/postgresAdapter";
import type { ResearchRun, ScheduledWorkbench } from "./model";

async function researchStorage() {
  await ensureStorageReady();
  const adapter = getPostgresStorageAdapter();
  if (!adapter.isConfigured()) return undefined;
  if (!adapter.isConnected()) throw new Error("Watchlist storage is unavailable");
  return adapter;
}

export async function readOwnedResearch(id: string, wallet: string) {
  const adapter = await researchStorage();
  if (adapter) return adapter.readOwnedWatchlistResearch(id, wallet);
  const entry = await getWatchlistEntry(id);
  return entry?.walletAddress.toLowerCase() === wallet.toLowerCase() ? entry : undefined;
}

export async function changeResearch(id: string, wallet: string, selection: ScheduledWorkbench[], now: string) {
  const adapter = await researchStorage();
  if (adapter) return adapter.changeWatchlistResearch(id, wallet, selection, now);
  const entry = await getWatchlistEntry(id);
  if (entry?.walletAddress.toLowerCase() !== wallet.toLowerCase()) return undefined;
  entry.researchWorkbenches = selection;
  entry.researchNextAt = selection.length ? now : undefined;
  return entry;
}

export async function claimResearch(now: string, lease: string, limit: number) {
  const adapter = await researchStorage();
  if (adapter) return adapter.claimWatchlistResearch(now, lease, limit);
  return (await listWatchlistEntries())
    .filter((entry) => entry.researchNextAt && entry.researchNextAt <= now)
    .sort((a, b) => a.researchNextAt!.localeCompare(b.researchNextAt!) || a.id.localeCompare(b.id))
    .slice(0, limit)
    .map((entry) => {
      entry.researchNextAt = lease;
      return { ...entry };
    });
}

export async function finishResearch(id: string, lease: string, nextAt: string, history: ResearchRun[]) {
  const adapter = await researchStorage();
  if (adapter) return adapter.finishWatchlistResearch(id, lease, nextAt, history);
  const entry = await getWatchlistEntry(id);
  if (entry?.researchNextAt !== lease) return false;
  entry.researchNextAt = nextAt;
  entry.researchHistory = history;
  return true;
}
