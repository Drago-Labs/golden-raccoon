# Research workbench localisation

The research workbenches under `/insights/*` take their words from namespaced
message catalogues. English is the source catalogue; Turkish ships for the
shared research components and for the ten workbenches listed below. Every
other workbench still renders its original English and can be moved over one
namespace at a time.

Locale selection is unchanged: `requestLocale()` reads the `gr-locale` cookie
(set by the language selector on `/history`) and falls back to
`Accept-Language`, then to English.

## Layout

| Path | Responsibility |
| --- | --- |
| `frontend/src/i18n/research/core.ts` | Catalogue types, `defineNamespace`, the `researchMessages(namespace, locale)` translator: interpolation, plural forms, rich-text tags, English fallback |
| `frontend/src/i18n/research/client.tsx` | `ResearchLocaleProvider` and the `useResearchMessages(namespace)` hook for client components |
| `frontend/src/i18n/research/catalogues/<namespace>/en.ts` | Source catalogue of one namespace |
| `frontend/src/i18n/research/catalogues/<namespace>/tr.ts` | Turkish catalogue, checked with `satisfies Translation<typeof en>` |
| `frontend/src/i18n/research/catalogues/<namespace>/index.ts` | The namespace object components import |
| `frontend/src/i18n/research/registry.ts` | Every extracted namespace; drives the tests |
| `frontend/src/components/research/_kit/` | Shared research components: `WorkbenchPage`, `WorkbenchEmpty`, `WorkbenchLoading`, `WorkbenchError` |
| `frontend/tests/features/research-i18n/` | Catalogue, hard-coded-string, translator and component tests |

## Namespaces

One namespace per workbench, named after its route, plus `research-kit` for the
shared components.

| Namespace | Surface |
| --- | --- |
| `research-kit` | Shared page frame and states in `components/research/_kit` |
| `social-coordination` | Social pattern workbench |
| `signing-inspector` | Signing payload inspector |
| `peg-observations` | Peg deviation workspace |
| `news-lineage` | Story lineage |
| `evidence-coverage` | Evidence coverage explorer |
| `report-comparison` | Snapshot comparison |
| `liquidity-depth` | Liquidity depth workbench |
| `exposure-map` | Shared exposure map |
| `channel-continuity` | Channel continuity inspector |
| `risk-explanations` | Risk explanation workbench |

### Why these ten

The repository has no usage analytics and no workbench registry or navigation
order to rank by, so "most used" is taken from how the product itself links to
the workbenches. These ten are the ones the core product surfaces deep-link
into — the agent analysis and result panels, the token table, the portfolio,
wallet-portfolio and risk-score cards, the source snapshot list, the snapshot
actions and the transaction preview — and they are also the ten most referenced
`/insights/*` routes across `frontend/src`, `frontend/tests`, `frontend/e2e`
and `docs` (at least 14 references each; the next workbench has 11). The count can be
reproduced with:

```bash
grep -rhoE "/insights/[a-z0-9-]+" frontend/src frontend/tests frontend/e2e docs | sort | uniq -c | sort -rn | head -12
```

## Writing messages

```ts
// catalogues/liquidity-depth/en.ts
export const en = {
  "venues.heading": "Venues ({count})",
  "status.ready": {
    one: "Analysis ready for {count} venue. Coverage is {state}.",
    other: "Analysis ready for {count} venues. Coverage is {state}.",
  },
} as const;
```

- **Keys** are dot-separated and grouped by area (`page.*`, `state.*`,
  `error.*`, then one group per component).
- **Placeholders** are `{name}`. The translator's parameter type is derived
  from the source text, so a missing or misspelled placeholder is a type error.
- **Plurals** are objects keyed by `Intl.PluralRules` category and selected by
  `count`. A translation may use a plain string where the source is plural;
  Turkish does not inflect a noun after a numeral.
- **Rich text** wraps a span in a tag and is rendered with `t.rich`:
  `t.rich("page.intro", { em: (chunk) => <em>{chunk}</em> })`.
- **Closed enums** shown as labels (`complete`, `partial`…) are looked up with a
  template key, `t(\`coverageState.${coverage.state}\`)`, which the compiler
  checks against the union.

Client components call `useResearchMessages(namespace)`; server components and
pages call `researchMessages(namespace, locale)` with the locale from
`requestLocale()`. Pages stay server components: `WorkbenchPage` receives
translated strings and wraps the workbench in `ResearchLocaleProvider`. Without
a provider a component renders English, which is what the existing component
tests exercise.

## What is not translated

- Data values: asset codes and symbols, addresses, hashes, identifiers, URLs,
  amounts, timestamps.
- Free text returned by the research APIs: error messages and codes, coverage
  notes, qualifications, reasons and evidence content are rendered as returned.
- Number and date formatting, which is unchanged.

## Turkish terminology

Technical terms that Turkish practitioners keep are kept (Soroban, Stellar,
ledger, trustline, token, stablecoin, peg, permit, hash, bps). The recurring
product terms are fixed: workbench → çalışma alanı, inspector → inceleyici,
explorer → gezgin, evidence → kanıt, coverage → kapsam, source → kaynak,
snapshot → anlık görüntü, claim → iddia, observation → gözlem, threshold →
eşik, issuer → ihraççı, venue → platform, exposure → maruziyet, dashboard →
kontrol paneli.

## Guards

`tests/features/research-i18n/catalogue.test.ts`, for every registered
namespace:

- every source key exists in Turkish, and Turkish has no key the source lacks;
- placeholders and rich-text tags match between locales, and across the plural
  forms of one message;
- every key passed to `t(...)` in the namespace's components exists, and every
  catalogue key is referred to by a component.

`tests/features/research-i18n/hardcoded-strings.test.ts` parses the shared
components and every registered workbench (components and page) with the
TypeScript compiler and fails on JSX text, on strings in user-facing attributes
(`aria-label`, `title`, `placeholder`, `alt`…), on strings rendered straight
into JSX, and on any other string or template literal that reads like prose.
Module specifiers, type positions, property names, comparison operands,
`className`/`data-*` attributes, utility-class lists and catalogue keys are
skipped. Non-linguistic tokens the scan would otherwise report are listed, each
with a reason, in `NON_LINGUISTIC` at the top of the test. The scan is a
heuristic: a single lower-case word assigned outside JSX and outside a label
map is not reported, so review still matters.

## Adding a workbench

1. Create `catalogues/<slug>/en.ts`, `tr.ts` and `index.ts`.
2. Replace the strings in `components/research/<slug>` and
   `app/insights/<slug>/page.tsx` with `t(...)` calls; render the page through
   `WorkbenchPage`.
3. Add the namespace to `registry.ts`. The tests above now cover it.

## Verification

```bash
cd frontend && npx vitest run tests/features/research-i18n
```
