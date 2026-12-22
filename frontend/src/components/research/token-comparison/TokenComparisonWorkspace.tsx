"use client";

import { useRef, useState } from "react";
import { LiveRegion } from "@/components/a11y/LiveRegion";
import type { TokenComparisonReport } from "@/server/research/token-comparison/schema";
import { AssetPairForm, type PairInitial, type PairRequest } from "./AssetPairForm";
import { ComparisonResult } from "./ComparisonResult";
import { SaveComparison } from "./SaveComparison";

type View =
  | { status: "idle" }
  | { status: "loading"; request: PairRequest }
  | { status: "error"; code: string; message: string }
  | { status: "ready"; comparison: TokenComparisonReport };

/**
 * The comparison workspace: two asset inputs, a workbench selection, and the
 * result. A comparison runs only when the form is submitted, and a response
 * that arrives after a newer request was started is discarded.
 */
export function TokenComparisonWorkspace({
  initial,
  endpoint = "/api/insights/token-comparison",
  saveEndpoint,
}: {
  initial?: PairInitial;
  endpoint?: string;
  saveEndpoint?: string;
}) {
  const [view, setView] = useState<View>({ status: "idle" });
  const generation = useRef(0);

  async function compare(request: PairRequest) {
    generation.current += 1;
    const current = generation.current;

    setView({ status: "loading", request });

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify(request),
      });
      const payload = await response.json();

      if (current !== generation.current) return;

      if (!response.ok) {
        setView({
          status: "error",
          code: typeof payload?.error === "string" ? payload.error : "token_comparison_failed",
          message:
            typeof payload?.message === "string"
              ? payload.message
              : typeof payload?.detail === "string"
                ? payload.detail
                : "The two assets could not be compared.",
        });
        return;
      }

      setView({ status: "ready", comparison: payload.comparison });
    } catch {
      if (current !== generation.current) return;
      setView({ status: "error", code: "network_error", message: "The comparison request could not be completed." });
    }
  }

  const statusMessage =
    view.status === "loading"
      ? "Comparing the two assets against one data window."
      : view.status === "error"
        ? `Comparison failed: ${view.message}`
        : view.status === "ready"
          ? `Comparison ready. ${view.comparison.coverage.different} rows differ and ${view.comparison.coverage.notComparable} are not comparable.`
          : "";

  return (
    <div className="space-y-6" data-testid="token-comparison">
      <LiveRegion message={statusMessage} />

      <section aria-labelledby="token-comparison-form-heading" className="rounded-xl border border-white/10 p-4">
        <h2 id="token-comparison-form-heading" className="text-sm font-semibold">
          Choose two assets
        </h2>
        <div className="mt-3">
          <AssetPairForm initial={initial} busy={view.status === "loading"} onCompare={(request) => void compare(request)} />
        </div>
      </section>

      {view.status === "idle" ? (
        <p className="rounded-xl border border-dashed border-white/15 px-4 py-6 text-sm text-subtle">
          No comparison yet. Enter two different assets and compare them.
        </p>
      ) : null}

      {view.status === "loading" ? (
        <div className="grid gap-4 md:grid-cols-2">
          {(["left", "right"] as const).map((side) => (
            <p key={side} role="status" className="rounded-xl border border-white/10 px-4 py-6 text-sm text-subtle" data-testid={`loading-${side}`}>
              {side === "left" ? "Left" : "Right"} · <span className="break-all font-mono">{view.request[side].query}</span>: running
              the risk report{view.request.workbenches.length > 0 ? ` and ${view.request.workbenches.length} workbench${view.request.workbenches.length === 1 ? "" : "es"}` : ""}…
            </p>
          ))}
        </div>
      ) : null}

      {view.status === "error" ? (
        <div role="alert" className="rounded-xl border border-red-300/35 bg-red-400/8 px-4 py-4 text-sm text-red-200">
          <p className="font-semibold">These assets could not be compared.</p>
          <p className="mt-1 text-xs">{view.message}</p>
          <p className="mt-1 font-mono text-[11px] opacity-80">{view.code}</p>
        </div>
      ) : null}

      {view.status === "ready" ? (
        <>
          <ComparisonResult comparison={view.comparison} />
          <SaveComparison key={view.comparison.generatedAt} comparison={view.comparison} endpoint={saveEndpoint} />
        </>
      ) : null}
    </div>
  );
}
