import { SocialPatternWorkbench } from "@/components/research/social-coordination/SocialPatternWorkbench";
import { WorkbenchPage } from "@/components/research/_kit/WorkbenchPage";
import { socialCoordinationMessages } from "@/i18n/research/catalogues/social-coordination";
import { researchMessages } from "@/i18n/research/core";
import { requestLocale } from "@/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { locale } = await requestLocale();
  const t = researchMessages(socialCoordinationMessages, locale);

  return { title: t("page.title"), description: t("page.description") };
}

export default async function SocialCoordinationPage({
  searchParams,
}: {
  searchParams: Promise<{ account?: string; network?: string }>;
}) {
  const [params, { locale }] = await Promise.all([searchParams, requestLocale()]);
  const t = researchMessages(socialCoordinationMessages, locale);

  return (
    <WorkbenchPage locale={locale} title={t("page.title")} intro={t("page.intro")}>
      <SocialPatternWorkbench account={params.account ?? null} network={params.network ?? null} />
    </WorkbenchPage>
  );
}
