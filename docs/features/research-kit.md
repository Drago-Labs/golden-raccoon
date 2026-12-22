# Research shared toolkit

Research workbenches share a small kit under `frontend/src/server/research/_kit/` so typed errors, report states, limit helpers, coverage notices, and Horizon pagination stay consistent.

## Modules

| Module | Purpose |
|--------|---------|
| `errors` | `ResearchState` / `ResearchStateWithEmpty`, `ResearchError`, `defineResearchError`, `ProviderState` helpers |
| `limits` | `clampList`, `batchKeys`, `maxItemsFromPages` — keep the first N items and count omissions |
| `coverage` | `CoverageNotice` model, `coverageMessage`, `buildCoverageNotice` |
| `pagination` | `nextCursor`, `resolvePageCursor` for Horizon `paging_token` walks |

Import from `@/server/research/_kit` (or a relative `../_kit` path inside a workbench).

## Conventions

- **State, not invention.** A missing provider is `unavailable` or `partial`. Do not invent balances, causes, or routes.
- **Typed errors for invalid input.** Use `defineResearchError("FeatureError")` with a domain code union. Callers branch on `code`.
- **Domain bounds stay local.** Each workbench keeps its own `*_LIMITS` constants. Shared helpers only clamp and batch.
- **Coverage names gaps.** Prefer the shared notice model; keep domain copy in the workbench.
- **Pagination reports duplicates.** A repeated cursor stops the walk and is marked duplicate; it is never skipped silently.

## Migrating a workbench

1. Replace local `"complete" \| "partial" \| "unavailable"` aliases with `ResearchState` (or `ResearchStateWithEmpty` when `empty` is used).
2. Replace hand-rolled error classes with `defineResearchError` (or `extends ResearchError`).
3. Import `clampList` / `batchKeys` / pagination helpers from the kit; delete local copies.
4. Keep public exports and message text stable so existing tests stay green.

## Verification

From `frontend/`:

```bash
npx vitest run tests/features/research-kit
```

Stellar-classic workbenches migrated onto the kit (account-*, balance-reconciliation, claimable-balances, clawback-history, stellar-holders, toml-health, tx-*, path-payment, sponsorship-map) should keep their feature tests passing unchanged.
