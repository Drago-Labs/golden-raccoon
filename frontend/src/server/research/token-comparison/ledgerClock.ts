/**
 * Reads the latest closed ledger of one Stellar network.
 *
 * It is called once per comparison, before either side is fetched, to anchor
 * the shared ledger range. It is a single public Horizon read: no account, no
 * signature, nothing written.
 */
import { getStellarDataApiUrls, getStellarNetwork } from "@/lib/stellar/config";
import { TOKEN_COMPARISON_LIMITS } from "./limits";
import type { LedgerAnchor } from "./window";

export type LedgerClock = (network: LedgerAnchor["network"]) => Promise<LedgerAnchor>;

type LedgerPage = { _embedded?: { records?: Array<{ sequence?: number; closed_at?: string }> } };

export function createHorizonLedgerClock(fetchImpl: typeof fetch = fetch): LedgerClock {
  return async (network) => {
    const config = getStellarNetwork(network);

    if (!config) throw new Error(`Unsupported Stellar network: ${network}`);

    let lastError: unknown = null;

    for (const base of getStellarDataApiUrls(config)) {
      try {
        const response = await fetchImpl(`${base.replace(/\/$/, "")}/ledgers?order=desc&limit=1`, {
          cache: "no-store",
          signal: AbortSignal.timeout(TOKEN_COMPARISON_LIMITS.ledgerClockTimeoutMs),
        });

        if (!response.ok) throw new Error(`Horizon responded with HTTP ${response.status}.`);

        const record = ((await response.json()) as LedgerPage)._embedded?.records?.[0];

        if (!record || typeof record.sequence !== "number" || !Number.isInteger(record.sequence) || record.sequence < 1) {
          throw new Error("Horizon did not return a ledger sequence.");
        }

        return { network, sequence: record.sequence, closedAt: typeof record.closed_at === "string" ? record.closed_at : null };
      } catch (error) {
        lastError = error;
      }
    }

    throw lastError instanceof Error ? lastError : new Error("Horizon could not be reached.");
  };
}
