import { ReportComparison } from "@/components/research/report-comparison/ReportComparison";
import { WorkbenchPage } from "@/components/research/_kit/WorkbenchPage";
import { reportComparisonMessages } from "@/i18n/research/catalogues/report-comparison";
import { researchMessages } from "@/i18n/research/core";
import { requestLocale } from "@/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { locale } = await requestLocale();
  const t = researchMessages(reportComparisonMessages, locale);

  return { title: t("page.title"), description: t("page.description") };
}

export default async function ReportComparisonPage({
  searchParams,
}: {
  searchParams: Promise<{ left?: string; right?: string; account?: string; network?: string }>;
}) {
  const [params, { locale }] = await Promise.all([searchParams, requestLocale()]);
  const t = researchMessages(reportComparisonMessages, locale);

  return (
    <WorkbenchPage locale={locale} title={t("page.title")} intro={t("page.intro")}>
      <ReportComparison
        initialLeftId={params.left}
        initialRightId={params.right}
        account={params.account ?? null}
        network={params.network ?? null}
      />
    </WorkbenchPage>
  );
}
