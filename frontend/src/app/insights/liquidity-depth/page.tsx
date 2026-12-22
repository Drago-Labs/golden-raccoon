import { LiquidityWorkbench } from "@/components/research/liquidity-depth/LiquidityWorkbench";
import { WorkbenchPage } from "@/components/research/_kit/WorkbenchPage";
import { liquidityDepthMessages } from "@/i18n/research/catalogues/liquidity-depth";
import { researchMessages } from "@/i18n/research/core";
import { requestLocale } from "@/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { locale } = await requestLocale();
  const t = researchMessages(liquidityDepthMessages, locale);

  return { title: t("page.title"), description: t("page.description") };
}

export default async function LiquidityDepthPage({
  searchParams,
}: {
  searchParams: Promise<{ account?: string; network?: string }>;
}) {
  const [params, { locale }] = await Promise.all([searchParams, requestLocale()]);
  const t = researchMessages(liquidityDepthMessages, locale);

  return (
    <WorkbenchPage locale={locale} title={t("page.title")} intro={t("page.intro")}>
      <LiquidityWorkbench account={params.account ?? null} network={params.network ?? null} />
    </WorkbenchPage>
  );
}
