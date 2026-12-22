# Token comparison evidence

## Evidence items

Every row of the table is one evidence item, identified by a stable key.

### Risk report (`risk_report`)

Built from the same redacted public document a risk snapshot stores
(`redactRiskReportSnapshot`), plus the scan's public market fields.

| Key | Value | Unit | Placed in the window by |
| --- | --- | --- | --- |
| `risk.buy_risk` | number | points (0–100) | report generation time |
| `risk.confidence` | number | ratio (0–1) | report generation time |
| `risk.verdict` | text | — | report generation time |
| `risk.sources_connected` | number | sources | report generation time |
| `market.liquidity_usd`, `market.volume_24h_usd`, `market.market_cap_usd`, `market.fdv_usd` | number | USD | report generation time |
| `market.price_change_24h` | number | % | report generation time |
| `risk.source.<label>` | text (`connected` / `unavailable`) | — | the source's own `checkedAt`, else report generation time |
| `risk.missing.<field>` | text (`<impact> impact`) | — | report generation time |

Top reasons are prose about one asset. They are shown per side and are not
aligned or diffed.

### Holder distribution (`stellar-holders`)

From `measureHolderDistribution`. Placed in the window by `ledgerClosedAt`.

| Key | Value | Unit |
| --- | --- | --- |
| `holders.issued_supply` | amount | base units (10⁻⁷) |
| `holders.holder_accounts` | number | accounts |
| `holders.top1_share`, `holders.top10_share` | number | % of held supply |
| `holders.coverage` | text | — |

When paging was truncated, the count and share items carry a coverage gap and
their rows are `not_comparable`. Issued supply does not depend on paging.

### Issuance ledger (`issuance-ledger`)

From `reconcileIssuance`, called with the shared `fromLedger` / `toLedger`.
Placed in the window by the ledger range the report says it read.

| Key | Value | Unit |
| --- | --- | --- |
| `issuance.mint_operations` | number | operations |
| `issuance.burn_operations` | number | operations |
| `issuance.net_issued` | amount | stroops |

When the operation history was truncated inside the range, all three carry a
coverage gap.

## Recorded fixtures

Under `frontend/tests/features/token-comparison/data/`:

| File | Content |
| --- | --- |
| `scan-usdc.json` | Recorded risk report of a classic Stellar asset (three sources, market data). |
| `scan-aqua.json` | A second classic asset: different score and verdict, one extra source, one missing-data marker, no volume. |
| `scan-evm.json` | An EVM token, for the cross-chain case. |
| `holders.json` | Horizon-shaped supply and trustline reads for both classic assets. |
| `issuance.json` | Issuer operations for both classic assets inside the fixture ledger range. |

`fixtures.ts` derives the failure cases from these: a scan shifted in time
(stale side), a source with an old `checkedAt`, a holder read with an old or
missing ledger close time, truncated reads, provider failures and timeouts.
The workbench adapters in the tests call the real `stellar-holders` and
`issuance-ledger` services over the recorded reads. No test touches a network.

## Limits

| Limit | Value |
| --- | --- |
| Request body | 8192 bytes |
| Query length | 260 characters |
| Maximum data age | 60 s – 24 h, default 15 min |
| Collection budget | 90 s after the as-of instant |
| Ledger lookback | 1 – 120 960 ledgers, default 17 280 |
| Concurrent reads | 2 |
| Read timeout | 45 s |
| Items per group | 240 |
| Saved comparison | 256 KiB |
| Compare rate limit | 8 / minute |
| Save rate limit | 10 / minute, shared with risk snapshots |

## Coverage gaps

`coverage.state` is `complete` only when no row is `not_comparable`, `partial`
when at least one is, and `empty` when neither side returned evidence. Nothing
is interpolated, and a side that could not be read is never treated as a side
that reported nothing.
