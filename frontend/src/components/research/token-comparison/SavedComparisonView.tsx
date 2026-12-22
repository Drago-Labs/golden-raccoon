import Link from "next/link";
import type { PublicSavedComparison } from "@/server/research/token-comparison/savedComparison";
import { ComparisonResult } from "./ComparisonResult";
import { formatInstant, sideName } from "./format";

function rerunHref(snapshot: PublicSavedComparison): string {
  const { sides, selectedWorkbenches } = snapshot.document.comparison;
  const query = new URLSearchParams({ left: sides.left.input.query, right: sides.right.input.query });

  if (sides.left.input.chain) query.set("leftChain", sides.left.input.chain);
  if (sides.right.input.chain) query.set("rightChain", sides.right.input.chain);
  if (selectedWorkbenches.length > 0) query.set("workbenches", selectedWorkbenches.join(","));

  return `/insights/token-comparison?${query.toString()}`;
}

/**
 * The permalink view of a saved comparison.
 *
 * It renders the stored document and nothing else: no provider is called when
 * the link is opened. Running the comparison again is a separate, explicit
 * link, and it produces a new comparison with a new window.
 */
export function SavedComparisonView({ snapshot }: { snapshot: PublicSavedComparison }) {
  const comparison = snapshot.document.comparison;

  return (
    <div className="mx-auto max-w-6xl space-y-6 py-4 sm:py-8" data-testid="saved-comparison">
      <header className="rounded-xl border border-white/15 p-5">
        <p className="text-xs uppercase tracking-[0.18em] text-subtle">Saved token comparison</p>
        <h1 className="mt-2 text-3xl font-semibold">
          {sideName(comparison.sides.left)} and {sideName(comparison.sides.right)}
        </h1>
        <p className="mt-3 max-w-3xl text-sm" data-testid="stored-notice">
          This is the stored comparison from {formatInstant(comparison.generatedAt)}, shown with the data window it was
          computed from. It was not re-run when you opened this link.
        </p>
        <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-3">
          <div>
            <dt className="text-subtle">Saved</dt>
            <dd className="tabular-nums">{formatInstant(snapshot.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-subtle">Link expires</dt>
            <dd className="tabular-nums">{formatInstant(snapshot.expiresAt)}</dd>
          </div>
          <div>
            <dt className="text-subtle">Canonical SHA-256</dt>
            <dd className="break-all font-mono text-[11px]">{snapshot.canonicalHash}</dd>
          </div>
        </dl>
        <p className="mt-4 flex flex-wrap gap-4 text-sm">
          <a href={`/api/snapshots/${snapshot.id}?download=1`} className="underline underline-offset-2">
            Download JSON
          </a>
          <Link href={rerunHref(snapshot)} className="underline underline-offset-2">
            Run this comparison again (new data window)
          </Link>
        </p>
      </header>

      <ComparisonResult comparison={comparison} />

      <p className="rounded-xl border border-white/10 p-4 text-xs text-subtle">
        <strong>Information only.</strong> This is not financial advice. The hash proves the stored comparison has not
        changed; it does not prove that upstream providers were correct.
      </p>
    </div>
  );
}
