"use client";

import { StatusBadge } from "@/components/a11y/StatusBadge";
import { WorkbenchEmpty } from "@/components/research/_kit/WorkbenchState";
import { useResearchMessages } from "@/i18n/research/client";
import { liquidityDepthMessages } from "@/i18n/research/catalogues/liquidity-depth";
import type { VenueAnalysis } from "@/server/research/liquidity-depth/schema";

/**
 * Venue picker. Each option states its model, because an order-book figure and
 * a pool figure mean different things and must never be compared as if they did
 * not.
 */
export function VenueSelector({
  venues,
  selectedVenueId,
  onSelect,
}: {
  venues: VenueAnalysis[];
  selectedVenueId: string | null;
  onSelect: (venueId: string) => void;
}) {
  const t = useResearchMessages(liquidityDepthMessages);

  if (venues.length === 0) {
    return <WorkbenchEmpty>{t("venues.empty")}</WorkbenchEmpty>;
  }

  return (
    <div role="radiogroup" aria-label={t("venues.label")} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {venues.map((analysis) => {
        const selected = analysis.venue.venueId === selectedVenueId;

        return (
          <button
            key={analysis.venue.venueId}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onSelect(analysis.venue.venueId)}
            className={`rounded-xl border p-3 text-left transition focus-visible:outline-2 focus-visible:outline-[var(--color-brand)] ${
              selected ? "border-[var(--color-brand)]" : "border-white/15 hover:border-white/30"
            }`}
          >
            <span className="block text-sm font-medium">{analysis.venue.label}</span>
            <span className="mt-1 block text-xs text-subtle">
              {t("venues.modelAndFee", { model: t(`model.${analysis.venue.model}`), feeBps: analysis.venue.feeBps })}
            </span>
            <span className="mt-1 block text-xs text-subtle">
              {t("venues.pairOnChain", {
                base: analysis.venue.base.symbol,
                quote: analysis.venue.quote.symbol,
                chain: analysis.venue.base.chainId,
              })}
            </span>
            <span className="mt-2 block">
              <StatusBadge tone={analysis.state === "complete" ? "success" : analysis.state === "partial" ? "warning" : "danger"}>
                {t(`venueState.${analysis.state}`)}
              </StatusBadge>
            </span>
          </button>
        );
      })}
    </div>
  );
}
