import { ExposureMap } from "@/components/research/exposure-map/ExposureMap";
import { WorkbenchPage } from "@/components/research/_kit/WorkbenchPage";
import { exposureMapMessages } from "@/i18n/research/catalogues/exposure-map";
import { researchMessages } from "@/i18n/research/core";
import { requestLocale } from "@/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { locale } = await requestLocale();
  const t = researchMessages(exposureMapMessages, locale);

  return { title: t("page.title"), description: t("page.description") };
}

export default async function ExposureMapPage({
  searchParams,
}: {
  searchParams: Promise<{ wallet?: string; network?: string }>;
}) {
  const [params, { locale }] = await Promise.all([searchParams, requestLocale()]);
  const t = researchMessages(exposureMapMessages, locale);

  return (
    <WorkbenchPage locale={locale} title={t("page.title")} intro={t("page.intro")}>
      <ExposureMap walletAddress={params.wallet ?? null} network={params.network ?? null} />
    </WorkbenchPage>
  );
}
