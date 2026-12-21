import type { ReactNode } from "react";
import { headers } from "next/headers";

export default async function InsightsLayout({ children }: { children: ReactNode }) {
  const state = (await headers()).get("x-gr-workbench-state");
  if (state === "disabled" || state === "unavailable") {
    return (
      <main className="mx-auto max-w-3xl p-8">
        <h1 className="text-2xl font-semibold">Workbench unavailable</h1>
        <p className="mt-3">{state === "disabled" ? "An operator has paused this workbench." : "Workbench status could not be loaded."}</p>
      </main>
    );
  }

  return (
    <div className="insights-surface">
      {state === "beta" && <p role="status" className="bg-amber-900 px-4 py-2 text-center">This workbench is in beta.</p>}
      {children}
      <aside aria-label="Evidence coverage" className="mx-auto max-w-6xl px-4 pb-6 text-sm text-muted">
        Coverage depends on the available sources and query window. Review the workbench&apos;s evidence and coverage details before relying on its results.
      </aside>
    </div>
  );
}
