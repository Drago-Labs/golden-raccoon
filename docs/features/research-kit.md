# Research shared toolkit

Research workbenches share a small kit under `frontend/src/server/research/_kit/` so typed errors, report states, limit helpers, coverage notices, Horizon pagination, and EVM ABI/RPC helpers stay consistent.

## Modules

| Module | Purpose |
|--------|---------|
| `errors` | `ResearchState` / `ResearchStateWithEmpty`, `ResearchError`, `defineResearchError`, `ProviderState` helpers |
| `limits` | `clampList`, `batchKeys`, `maxItemsFromPages` — keep the first N items and count omissions |
| `coverage` | `CoverageNotice` model, `coverageMessage`, `buildCoverageNotice` |
| `pagination` | `nextCursor`, `resolvePageCursor` for Horizon `paging_token` walks |
| `evmAbi` | `toHexQuantity`, `encodeAddressArg`, `encodeUint256Arg`, `decodeAddress`, `decodeUint` |
| `evmRpc` | `EvmRpcError` / `defineEvmRpcError`, `createJsonRpcRequester`, `ethCallOrNull`, `ethBlockNumber`, `ethBlockHash`, `EvmFeatureError` / `defineEvmFeatureError` |

Import from `@/server/research/_kit` (or a relative `../_kit` path inside a workbench).

## Conventions

- **State, not invention.** A missing provider is `unavailable` or `partial`. Do not invent balances, causes, or routes.
- **Typed errors for invalid input.** Use `defineResearchError("FeatureError")` with a domain code union when the shape is `code` + message. EVM report failures that carry `kind` + `retryable` use `defineEvmFeatureError` / `defineEvmRpcError`.
- **Domain bounds stay local.** Each workbench keeps its own `*_LIMITS` constants. Shared helpers only clamp and batch.
- **Coverage names gaps.** Prefer the shared notice model when the workbench uses a three-state string notice; keep structured domain coverage objects local.
- **Pagination reports duplicates.** A repeated cursor stops the walk and is marked duplicate; it is never skipped silently.
- **EVM RPC clients stay thin.** Feature ports (call/logs/blockHash) stay in the workbench; HTTP envelope and ABI word helpers come from the kit.

## Migrating a workbench

1. Replace local `"complete" \| "partial" \| "unavailable"` aliases with `ResearchState` (or `ResearchStateWithEmpty` when `empty` is used).
2. Replace hand-rolled error classes with `defineResearchError` or `defineEvmFeatureError` / `defineEvmRpcError` as appropriate.
3. Import `clampList` / `batchKeys` / pagination / EVM ABI-RPC helpers from the kit; delete local copies.
4. Keep public exports and message text stable so existing tests stay green.

## Verification

From `frontend/`:

```bash
npx vitest run tests/features/research-kit
```

Stellar-classic workbenches migrated onto the kit (account-*, balance-reconciliation, claimable-balances, clawback-history, stellar-holders, toml-health, tx-*, path-payment, sponsorship-map) should keep their feature tests passing unchanged.

Stellar-classic workbenches migrated onto the kit should keep their feature tests passing unchanged. EVM workbenches (proxy-inspector, safe-inspector, permit-inspector, eoa-delegation, evm-lending-health, flash-loan-trace, merkle-claims, nft-metadata, source-bytecode, vault-accounting, and shared RPC clients such as lp-custody / allowance-inventory) should likewise keep existing tests green after dropping duplicated ABI/RPC helpers.
