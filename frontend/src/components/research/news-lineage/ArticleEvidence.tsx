"use client";

import { StatusBadge } from "@/components/a11y/StatusBadge";
import { WorkbenchEmpty } from "@/components/research/_kit/WorkbenchState";
import { useResearchMessages } from "@/i18n/research/client";
import { newsLineageMessages } from "@/i18n/research/catalogues/news-lineage";
import type { ArticleRef } from "@/server/research/news-lineage/schema";

/**
 * The original evidence behind a lineage.
 *
 * Provider identifiers and canonical URLs are retained verbatim so a decision
 * can be traced back. URLs are shown as text, never as links: this feature does
 * not send a reader to an attacker-supplied address on its own authority.
 */
export function ArticleEvidence({ articles }: { articles: ArticleRef[] }) {
  const t = useResearchMessages(newsLineageMessages);

  if (articles.length === 0) {
    return <WorkbenchEmpty>{t("evidence.empty")}</WorkbenchEmpty>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[44rem] border-collapse text-left text-sm">
        <caption className="py-2 text-left text-xs text-subtle">
          {t("evidence.caption")}
        </caption>
        <thead>
          <tr className="border-b border-white/10 text-xs uppercase tracking-wide text-subtle">
            <th scope="col" className="py-2 pr-3">{t("evidence.article")}</th>
            <th scope="col" className="py-2 pr-3">{t("evidence.outlet")}</th>
            <th scope="col" className="py-2 pr-3">{t("evidence.role")}</th>
            <th scope="col" className="py-2 pr-3">{t("evidence.language")}</th>
            <th scope="col" className="py-2 pr-3">{t("evidence.references")}</th>
          </tr>
        </thead>
        <tbody>
          {articles.map((article) => (
            <tr key={article.articleId} className="border-b border-white/5 align-top">
              <th scope="row" className="py-2 pr-3 font-medium">
                {article.title}
                {article.summary ? (
                  <span className="mt-1 block text-xs font-normal text-subtle">{article.summary}</span>
                ) : null}
              </th>
              <td className="py-2 pr-3 text-xs">
                {article.domain}
                {article.syndicatedFrom ? (
                  <span className="block text-subtle">{t("evidence.attributesTo", { source: article.syndicatedFrom })}</span>
                ) : null}
              </td>
              <td className="py-2 pr-3 text-xs">
                <StatusBadge tone={article.role === "independent" ? "success" : "neutral"}>
                  {t(`role.${article.role}`)}
                </StatusBadge>
                <span className="mt-1 block text-subtle">{article.roleReason}</span>
              </td>
              <td className="py-2 pr-3 text-xs">
                {article.language ?? <span className="text-subtle">{t("evidence.undeclared")}</span>}
                <span className="block text-subtle">{t("evidence.tokens", { count: article.tokenCount })}</span>
              </td>
              <td className="py-2 pr-3 text-xs">
                {article.originalId ? (
                  <span className="block break-all font-mono text-[11px]">{t("evidence.provider", { id: article.originalId })}</span>
                ) : null}
                {article.canonicalUrl ? (
                  <span className="block break-all font-mono text-[11px] text-subtle">{article.canonicalUrl}</span>
                ) : (
                  <span className="block text-subtle">{t("evidence.noUrl")}</span>
                )}
                {article.correctionOf ? (
                  <span className="block text-[#f2c86d]">{t("evidence.corrects", { id: article.correctionOf })}</span>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
