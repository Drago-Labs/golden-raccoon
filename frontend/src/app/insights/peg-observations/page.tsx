import { PegWorkspace } from "@/components/research/peg-observations/PegWorkspace";
import { WorkbenchPage } from "@/components/research/_kit/WorkbenchPage";
import { pegObservationsMessages } from "@/i18n/research/catalogues/peg-observations";
import { researchMessages } from "@/i18n/research/core";
import { requestLocale } from "@/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { locale } = await requestLocale();
  const t = researchMessages(pegObservationsMessages, locale);

  return { title: t("page.title"), description: t("page.description") };
}

export default async function PegObservationsPage({
  searchParams,
}: {
  searchParams: Promise<{ account?: string; network?: string }>;
}) {
  const [params, { locale }] = await Promise.all([searchParams, requestLocale()]);
  const t = researchMessages(pegObservationsMessages, locale);

  return (
    <WorkbenchPage
      locale={locale}
      title={t("page.title")}
      intro={t.rich("page.intro", { em: (chunk) => <em>{chunk}</em> })}
    >
      <PegWorkspace account={params.account ?? null} network={params.network ?? null} />
    </WorkbenchPage>
  );
}
