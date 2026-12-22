import { NewsLineagePanel } from "@/components/research/news-lineage/NewsLineagePanel";
import { WorkbenchPage } from "@/components/research/_kit/WorkbenchPage";
import { newsLineageMessages } from "@/i18n/research/catalogues/news-lineage";
import { researchMessages } from "@/i18n/research/core";
import { requestLocale } from "@/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { locale } = await requestLocale();
  const t = researchMessages(newsLineageMessages, locale);

  return { title: t("page.title"), description: t("page.description") };
}

export default async function NewsLineagePage({
  searchParams,
}: {
  searchParams: Promise<{ account?: string; network?: string }>;
}) {
  const [params, { locale }] = await Promise.all([searchParams, requestLocale()]);
  const t = researchMessages(newsLineageMessages, locale);

  return (
    <WorkbenchPage locale={locale} title={t("page.title")} intro={t("page.intro")}>
      <NewsLineagePanel account={params.account ?? null} network={params.network ?? null} />
    </WorkbenchPage>
  );
}
