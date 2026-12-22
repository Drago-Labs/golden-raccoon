"use client";

import Link from "next/link";
import { useMemo, useState, type KeyboardEvent } from "react";
import {
  INSIGHT_CATEGORIES,
  INSIGHT_CHAIN_FAMILIES,
  filterInsightFeatures,
  type InsightCategory,
  type InsightChainFamily,
  type InsightFeature,
} from "@/lib/insights/registry";

const chainLabels: Record<InsightChainFamily, string> = {
  evm: "EVM",
  stellar: "Stellar",
  multi: "Multi-chain",
};

const statusLabels: Record<InsightFeature["status"], string> = {
  available: "Available",
  beta: "Beta",
  operator: "Operator",
};

export function InsightsCatalogue() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<InsightCategory | "all">("all");
  const [chainFamily, setChainFamily] = useState<InsightChainFamily | "all">("all");
  const [selected, setSelected] = useState(0);

  const results = useMemo(
    () => filterInsightFeatures({ query, category, chainFamily }),
    [query, category, chainFamily],
  );

  const activeIndex = results.length === 0 ? 0 : Math.min(selected, results.length - 1);

  function onResultsKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.nativeEvent.isComposing) return;
    if (!results.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setSelected((current) => (current + 1) % results.length);
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setSelected((current) => (current - 1 + results.length) % results.length);
    }
    if (event.key === "Enter" && results[activeIndex]) {
      event.preventDefault();
      const link = document.getElementById(`insight-result-${activeIndex}`);
      link?.click();
    }
    if (event.key === "Home") {
      event.preventDefault();
      setSelected(0);
    }
    if (event.key === "End") {
      event.preventDefault();
      setSelected(results.length - 1);
    }
  }

  return (
    <div className="grid gap-6">
      <form
        role="search"
        aria-label="Filter research workbenches"
        className="grid gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-glass-bg)] p-4 sm:p-5"
        onSubmit={(event) => event.preventDefault()}
      >
        <label className="grid gap-2">
          <span className="text-sm font-medium">Search</span>
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setSelected(0);
            }}
            placeholder="Title, category, data source…"
            autoComplete="off"
            className="input-surface rounded-xl px-3 py-2 focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
            aria-controls="insight-results"
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-2">
            <span className="text-sm font-medium">Category</span>
            <select
              value={category}
              onChange={(event) => {
                setCategory(event.target.value as InsightCategory | "all");
                setSelected(0);
              }}
              className="input-surface rounded-xl px-3 py-2 focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
            >
              <option value="all">All categories</option>
              {INSIGHT_CATEGORIES.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-2">
            <span className="text-sm font-medium">Chain family</span>
            <select
              value={chainFamily}
              onChange={(event) => {
                setChainFamily(event.target.value as InsightChainFamily | "all");
                setSelected(0);
              }}
              className="input-surface rounded-xl px-3 py-2 focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
            >
              <option value="all">All chains</option>
              {INSIGHT_CHAIN_FAMILIES.map((entry) => (
                <option key={entry} value={entry}>
                  {chainLabels[entry]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="text-sm text-muted" aria-live="polite">
          {results.length} workbench{results.length === 1 ? "" : "es"} shown
        </p>
      </form>

      <div
        id="insight-results"
        role="listbox"
        aria-label="Research workbenches"
        tabIndex={0}
        onKeyDown={onResultsKeyDown}
        className="grid gap-3 focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
      >
        {results.map((feature, index) => {
          const selectedRow = index === activeIndex;
          return (
            <div
              key={feature.slug}
              role="option"
              aria-selected={selectedRow}
              onMouseMove={() => setSelected(index)}
              className={`rounded-2xl border transition ${
                selectedRow
                  ? "border-[var(--color-focus)] bg-[var(--color-nav-hover-bg)]"
                  : "border-[var(--color-border)] bg-[var(--color-glass-bg)] hover:border-[var(--color-focus)]"
              }`}
            >
              <Link
                id={`insight-result-${index}`}
                href={feature.href}
                onFocus={() => setSelected(index)}
                className="block p-4 focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="grid gap-1">
                    <span className="text-lg font-semibold">{feature.title}</span>
                    {feature.description ? (
                      <span className="max-w-3xl text-sm text-muted">{feature.description}</span>
                    ) : null}
                  </div>
                  <span className="rounded-full border border-[var(--color-border)] px-3 py-1 text-xs uppercase tracking-wide text-subtle">
                    {statusLabels[feature.status]}
                  </span>
                </div>
                <dl className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-subtle">
                  <div>
                    <dt className="sr-only">Chain family</dt>
                    <dd>{chainLabels[feature.chainFamily]}</dd>
                  </div>
                  <div>
                    <dt className="sr-only">Category</dt>
                    <dd>{feature.category}</dd>
                  </div>
                  <div>
                    <dt className="sr-only">Data sources</dt>
                    <dd>{feature.dataSources.join(" · ")}</dd>
                  </div>
                </dl>
              </Link>
            </div>
          );
        })}
        {!results.length ? (
          <p className="rounded-2xl border border-dashed border-[var(--color-border)] p-6 text-sm text-muted">
            No workbenches match these filters.
          </p>
        ) : null}
      </div>
    </div>
  );
}
