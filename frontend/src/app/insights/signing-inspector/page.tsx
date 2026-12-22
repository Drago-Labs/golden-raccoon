import { SigningInspector } from "@/components/research/signing-inspector/SigningInspector";
import { WorkbenchPage } from "@/components/research/_kit/WorkbenchPage";
import { signingInspectorMessages } from "@/i18n/research/catalogues/signing-inspector";
import { researchMessages } from "@/i18n/research/core";
import { requestLocale } from "@/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { locale } = await requestLocale();
  const t = researchMessages(signingInspectorMessages, locale);

  return { title: t("page.title"), description: t("page.description") };
}

export default async function SigningInspectorPage({
  searchParams,
}: {
  searchParams: Promise<{ account?: string; network?: string }>;
}) {
  const [params, { locale }] = await Promise.all([searchParams, requestLocale()]);
  const t = researchMessages(signingInspectorMessages, locale);

  return (
    <WorkbenchPage locale={locale} title={t("page.title")} intro={t("page.intro")}>
      <SigningInspector account={params.account ?? null} network={params.network ?? null} />
    </WorkbenchPage>
  );
}
