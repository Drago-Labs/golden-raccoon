import { InsightsCatalogue } from "@/components/insights/InsightsCatalogue";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Insights catalogue",
  description: "Browse every research workbench by chain family, category, and data sources.",
};

export default function InsightsCataloguePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-2">
        <p className="text-xs uppercase tracking-[0.18em] text-subtle">Golden Raccoon · Insights</p>
        <h1 className="text-3xl font-semibold">Research workbench catalogue</h1>
        <p className="max-w-3xl text-sm text-muted">
          Every insights route is registered here with its chain family, category, data sources, and status.
          Search and filter to open a workbench, or use the same registry from the command palette.
        </p>
      </header>
      <InsightsCatalogue />
    </main>
  );
}
