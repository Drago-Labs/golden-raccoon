import Link from "next/link";
import { TokenComparisonWorkspace } from "@/components/research/token-comparison/TokenComparisonWorkspace";
import { WORKBENCH_IDS, type WorkbenchId } from "@/server/research/token-comparison/schema";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Token comparison",
  description: "Compare two assets side by side, read against one shared data window.",
};

function text(value: string | undefined, max: number): string | undefined {
  const trimmed = value?.trim();

  return trimmed ? trimmed.slice(0, max) : undefined;
}

export default async function TokenComparisonPage({
  searchParams,
}: {
  searchParams: Promise<{ left?: string; right?: string; leftChain?: string; rightChain?: string; workbenches?: string }>;
}) {
  const params = await searchParams;
  const requested = (params.workbenches ?? "").split(",");
  const workbenches: WorkbenchId[] = WORKBENCH_IDS.filter((id) => requested.includes(id));

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-2">
        <p className="text-xs uppercase tracking-[0.18em] text-subtle">Golden Raccoon · Insights</p>
        <h1 className="text-3xl font-semibold">Token comparison</h1>
        <p className="max-w-3xl text-sm text-muted">
          Runs the risk report, and the workbenches you select, for two different assets and lines the evidence up side
          by side. One data window is fixed before either asset is fetched and both are read against it; evidence from
          outside that window is marked not comparable instead of being diffed. The comparison is read-only and re-scores
          nothing.
        </p>
        <p className="text-xs text-subtle">
          <Link href="/dashboard" className="underline underline-offset-2">
            Back to dashboard
          </Link>
        </p>
      </header>

      <TokenComparisonWorkspace
        initial={{
          left: text(params.left, 260),
          right: text(params.right, 260),
          leftChain: text(params.leftChain, 40),
          rightChain: text(params.rightChain, 40),
          workbenches,
        }}
      />
    </main>
  );
}
