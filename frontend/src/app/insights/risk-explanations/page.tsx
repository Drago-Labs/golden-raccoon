import { ExplanationWorkbench } from "@/components/research/risk-explanations/ExplanationWorkbench";
import { WorkbenchPage } from "@/components/research/_kit/WorkbenchPage";
import { riskExplanationsMessages } from "@/i18n/research/catalogues/risk-explanations";
import { researchMessages } from "@/i18n/research/core";
import { requestLocale } from "@/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { locale } = await requestLocale();
  const t = researchMessages(riskExplanationsMessages, locale);

  return { title: t("page.title"), description: t("page.description") };
}

export default async function RiskExplanationsPage({
  searchParams,
}: {
  searchParams: Promise<{ handoff?: string; account?: string; network?: string }>;
}) {
  const [params, { locale }] = await Promise.all([searchParams, requestLocale()]);
  const t = researchMessages(riskExplanationsMessages, locale);

  return (
    <WorkbenchPage locale={locale} title={t("page.title")} intro={t("page.intro")}>
      <ExplanationWorkbench
        handoffToken={params.handoff ?? null}
        account={params.account ?? null}
        network={params.network ?? null}
      />
    </WorkbenchPage>
  );
}
