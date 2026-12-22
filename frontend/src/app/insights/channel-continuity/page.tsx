import { ChannelContinuityInspector } from "@/components/research/channel-continuity/ChannelContinuityInspector";
import { WorkbenchPage } from "@/components/research/_kit/WorkbenchPage";
import { channelContinuityMessages } from "@/i18n/research/catalogues/channel-continuity";
import { researchMessages } from "@/i18n/research/core";
import { requestLocale } from "@/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { locale } = await requestLocale();
  const t = researchMessages(channelContinuityMessages, locale);

  return { title: t("page.title"), description: t("page.description") };
}

export default async function ChannelContinuityPage({
  searchParams,
}: {
  searchParams: Promise<{ account?: string; network?: string }>;
}) {
  const [params, { locale }] = await Promise.all([searchParams, requestLocale()]);
  const t = researchMessages(channelContinuityMessages, locale);

  return (
    <WorkbenchPage
      locale={locale}
      title={t("page.title")}
      intro={t("page.intro")}
      links={[{ href: "/insights/social-coordination", label: t("page.relatedSocial") }]}
    >
      <ChannelContinuityInspector account={params.account ?? null} network={params.network ?? null} />
    </WorkbenchPage>
  );
}
