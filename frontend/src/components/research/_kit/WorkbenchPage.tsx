import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import { ResearchLocaleProvider } from "@/i18n/research/client";
import { researchKitMessages } from "@/i18n/research/catalogues/kit";
import { researchMessages } from "@/i18n/research/core";

/**
 * The page frame every research workbench shares: the insights eyebrow, the
 * title and introduction, the way back to the dashboard, and the locale handed
 * down to the workbench's client components.
 *
 * It stays a server component. The page resolves the request locale and passes
 * in strings that are already translated, so nothing here needs a client
 * boundary beyond the locale provider itself.
 */
export function WorkbenchPage({
  locale,
  title,
  intro,
  links = [],
  children,
}: {
  locale: Locale;
  title: string;
  intro: ReactNode;
  /** Related workbenches, listed after the dashboard link. */
  links?: ReadonlyArray<{ href: string; label: string }>;
  children: ReactNode;
}) {
  const t = researchMessages(researchKitMessages, locale);

  return (
    <main lang={locale} className="mx-auto flex min-h-screen max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-2">
        <p className="text-xs uppercase tracking-[0.18em] text-subtle">{t("page.eyebrow")}</p>
        <h1 className="text-3xl font-semibold">{title}</h1>
        <p className="max-w-3xl text-sm text-muted">{intro}</p>
        <p className="text-xs text-subtle">
          <Link href="/dashboard" className="underline underline-offset-2">
            {t("page.backToDashboard")}
          </Link>
          {links.map((link) => (
            <Fragment key={link.href}>
              {" · "}
              <Link href={link.href} className="underline underline-offset-2">
                {link.label}
              </Link>
            </Fragment>
          ))}
        </p>
      </header>

      <ResearchLocaleProvider locale={locale}>{children}</ResearchLocaleProvider>
    </main>
  );
}
