import { EvidenceExplorer } from "@/components/research/evidence-coverage/EvidenceExplorer";
import { WorkbenchPage } from "@/components/research/_kit/WorkbenchPage";
import { evidenceCoverageMessages } from "@/i18n/research/catalogues/evidence-coverage";
import { researchMessages } from "@/i18n/research/core";
import { requestLocale } from "@/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { locale } = await requestLocale();
  const t = researchMessages(evidenceCoverageMessages, locale);

  return { title: t("page.title"), description: t("page.description") };
}

export default async function EvidenceCoveragePage({
  searchParams,
}: {
  searchParams: Promise<{ account?: string; network?: string }>;
}) {
  const [params, { locale }] = await Promise.all([searchParams, requestLocale()]);
  const t = researchMessages(evidenceCoverageMessages, locale);

  return (
    <WorkbenchPage locale={locale} title={t("page.title")} intro={t("page.intro")}>
      <EvidenceExplorer account={params.account ?? null} network={params.network ?? null} />
    </WorkbenchPage>
  );
}
