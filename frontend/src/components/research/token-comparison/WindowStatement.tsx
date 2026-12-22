import type { ComparisonWindow } from "@/server/research/token-comparison/schema";
import { formatInstant } from "./format";

/**
 * States, in words, the one data window both assets were read against.
 *
 * It is rendered directly above the differences on purpose: a reader should
 * not be able to see a difference without also seeing what it was computed
 * from.
 */
export function WindowStatement({ window, statement }: { window: ComparisonWindow; statement: string }) {
  return (
    <section
      aria-labelledby="token-comparison-window-heading"
      className="rounded-xl border border-white/15 p-4"
      data-testid="window-statement"
    >
      <h2 id="token-comparison-window-heading" className="text-sm font-semibold">
        Same data window for both assets
      </h2>
      <p className="mt-2 text-sm">{statement}</p>
      <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <dt className="text-subtle">Window fixed at</dt>
          <dd className="tabular-nums">{formatInstant(window.asOf)}</dd>
        </div>
        <div>
          <dt className="text-subtle">Evidence accepted from</dt>
          <dd className="tabular-nums">{formatInstant(window.opensAt)}</dd>
        </div>
        <div>
          <dt className="text-subtle">Evidence accepted until</dt>
          <dd className="tabular-nums">{formatInstant(window.closesAt)}</dd>
        </div>
        <div>
          <dt className="text-subtle">Ledger range</dt>
          <dd className="tabular-nums">
            {window.ledgerRange
              ? `${window.ledgerRange.fromLedger}–${window.ledgerRange.toLedger} on ${window.ledgerRange.network}`
              : "None"}
          </dd>
        </div>
      </dl>
    </section>
  );
}
