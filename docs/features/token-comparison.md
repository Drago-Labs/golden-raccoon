# Token comparison

Side-by-side comparison of two different assets. It runs the risk report, and
the workbenches the user selects, for both inputs and lines the evidence up in
one table with a typed difference per row.

## How it differs from the other comparison features

| Feature | Compares | Question |
| --- | --- | --- |
| [Snapshot comparison](report-comparison.md) | Two saved snapshots of **one** asset | What changed between two observations? |
| [Run comparison](run-comparison.md) | Two saved agent runs of **one** subject | Which part of the run moved? |
| Token comparison | **Two assets**, read now | How do these two assets differ? |

The first two refuse to compare different subjects. This one refuses to compare
the same subject (`identical_inputs`, `same_asset`). It shares the numeric
tolerance of the snapshot comparison (`COMPARISON_LIMITS.scoreEpsilon`) and the
same presentation helpers (`StatusBadge`, `LiveRegion`), so the three features
never disagree about whether a number moved or how a status is shown.

## The rule the feature exists for: one data window

**Differences are computed from the same data window for both assets, and the
output says so.**

Neither the risk report nor the workbenches can be asked for data "as of" a
past instant, so the guarantee is built from the other direction:

1. **The window is fixed first.** `compareTokens` validates the request without
   calling any provider, then fixes the window once: an as-of instant, the
   bounds derived from it, and — when a ledger-history workbench is selected —
   one ledger range anchored on the latest closed ledger, read a single time.
2. **Both sides get that window.** Every read of both sides is handed the same
   frozen object. A read cannot widen it, and no side has a window of its own.
3. **Every evidence item is checked against it afterwards.** Point-in-time
   evidence must be stamped inside `[opensAt, closesAt]`. Ledger-history
   evidence must have been read over exactly the shared ledger range.
4. **What does not fit is not diffed.** The row is `not_comparable`, with the
   reason in words.

| Window field | Meaning |
| --- | --- |
| `asOf` | The instant the window was fixed, before either side was fetched. |
| `opensAt` | `asOf − maxDataAgeSeconds`. Older evidence (a cached answer, for example) is outside. |
| `closesAt` | `asOf + 90 s`, the collection budget. Evidence stamped later is outside. |
| `ledgerRange` | `{ network, fromLedger, toLedger }`, with `toLedger` the latest ledger at `asOf` and `fromLedger = toLedger − ledgerLookback`. Null when no ledger-history workbench runs. |

The report carries the window (`window`) and the same window in words
(`windowStatement`). The page shows that sentence directly above the table and
repeats a short form of it in the table caption.

### When a row is `not_comparable`

A row is only `equal`, `different`, `only_left` or `only_right` once both sides
are known to have answered for the shared window. In order:

1. A value is outside the window (stale, late, unstamped, or read over another
   ledger range).
2. A read did not cover the whole window (truncated holder paging, truncated
   operation history).
3. The two sides report the item in different value forms.
4. The item is on one side only, and the other side failed, was skipped, or has
   any evidence of that group outside the window. Its silence then proves
   nothing.

Only when none of these applies is a one-sided item `only_left` / `only_right`.

## Difference types and deltas

| Type | Meaning |
| --- | --- |
| `equal` | Both values inside the window and equal (numbers within `1e-9`). |
| `different` | Both inside the window and different. |
| `only_left`, `only_right` | The other side answered for the same window and does not report the item. |
| `not_comparable` | No like-for-like pair exists for the window. Never carries a delta. |

Numeric rows carry `delta = { absolute, relativePercent, higher }`, where
`absolute` is right minus left, `relativePercent` is relative to the left value
(null when it is zero), and `higher` names the side. Amounts are integers in
base units, kept as decimal strings and subtracted with `BigInt`. Every row has
a `unit`. Text rows (verdict, source status) have no delta.

Row order is deterministic: group (risk report, then workbenches in catalogue
order), then a fixed reading order, then key. It does not depend on the order a
provider listed anything in.

## Data age

Each cell carries `observedAt` and `ageSeconds`. Each side carries `dataAge`:
oldest and newest observation, their ages, how many items carry no time and how
many are outside the window. Ages are measured at `generatedAt`, the instant
both sides had finished, so they do not drift when a saved comparison is opened
later.

## Inputs

Each side takes `{ query, chain? }` — the identifier forms the risk report
accepts (`CODE:ISSUER`, `XLM`, a Soroban contract id, an EVM address, a
DexScreener URL). The comparison does not define a second grammar. The risk
report is run without a wallet, so nothing wallet-specific can reach a result.

Rejected before any provider call: `invalid_request`, `unsupported_workbench`,
`identical_inputs`. Rejected after resolution, when two different inputs turn
out to be one asset: `same_asset`.

## Selectable workbenches

A workbench is selectable only if (1) its whole input is one asset, plus at
most a network and a ledger range; (2) it reports when its evidence was
observed, so the evidence can be placed in the window; and (3) its values mean
the same thing for any two assets.

| Workbench | Window basis | Evidence |
| --- | --- | --- |
| `stellar-holders` | Instant — the ledger close time of the read | Issued supply, holder accounts, top-1 and top-10 share, coverage state |
| `issuance-ledger` | Ledger range — given the shared range as input | Mint operations, burn operations, net issued in the range |

Both accept classic Stellar assets in the `CODE:ISSUER` form. For any other
asset the workbench is `skipped` on that side and its rows are
`not_comparable`. `issuance-ledger` also needs both assets on one Stellar
network, because a ledger range belongs to a network.

Not selectable, and why:

- Need a wallet session or account: `issuer-control`, `holder-dynamics`,
  `authority-history`.
- Input is not an asset (a domain, a contract, an account's positions):
  `toml-health`, `proxy-inspector`, `clmm-positions`.
- Take caller-supplied observations rather than reading them:
  `liquidity-depth`, `peg-observations`, `circulating-supply`.
- `clawback-history` reads a bounded page of issuer operations and does not
  report whether a given ledger range was covered, so its evidence cannot be
  proven to be inside the window.

Each adapter calls the workbench's own service. Nothing is re-implemented, and
the risk score is not recomputed.

## Failure isolation

Reads run two at a time, left and right of the same group together, each with a
45 second timeout. A read that fails, throws or times out is recorded as
`unavailable` on its own side and group. The other side and the other groups
are unaffected; the affected rows become `not_comparable`. A comparison where
both sides fail is a successful response with `coverage.state: "empty"`.

## Sharing: saved-report permalinks

A comparison is saved through the existing saved-report mechanism (risk
snapshots):

- Same storage record and table (`risk_snapshots`), same `snapshot_<uuid>` id,
  same permalink `/snapshots/<id>`, same download
  (`/api/snapshots/<id>?download=1`), same bounded expiry, same revocation
  route and token.
- **One permission model.** Whoever holds the link can read the comparison
  until it expires or is revoked. Only the holder of the revocation token,
  returned once at creation, can revoke it.
- **Stored, not re-run.** The stored document is the comparison that was shown,
  including its window. Opening the permalink calls no provider. "Run this
  comparison again" is an explicit link to the comparison page with the inputs
  pre-filled; it does not run until submitted and produces a new window.
- **Derived on the server.** Before storing, the rows, differences, data ages
  and window statement are rebuilt from the stored evidence and window. A
  window whose bounds do not follow from its `asOf` is rejected.
- **Privacy.** Each side is built from the same redacted public document a risk
  snapshot stores, and the saved document passes `assertPrivacySafeSnapshot`.

### Backward compatibility

A saved comparison is a variant of the record, not a change to it:

- Its `schema_version` is `token-comparison/1`; risk snapshots stay `1`.
- No migration is needed: `schema_version` is free text and `snapshot` is
  `jsonb`, and the existing constraints (hash format, expiry order,
  immutability trigger) apply unchanged.
- `readRiskSnapshot` is not modified. It rejects a comparison as
  `unknown_version`, so the snapshot comparison and every other risk-snapshot
  reader fail closed on one.
- `readSavedReport` reads a risk snapshot exactly as before and only tries the
  comparison reader after an `unknown_version`. Every other failure of a risk
  snapshot (revoked, expired, tampered) is returned unchanged.

## Modules

`frontend/src/server/research/token-comparison/`:

| Module | Responsibility |
| --- | --- |
| `schema.ts` | Versioned, strict request and report schemas; difference kinds. |
| `limits.ts` | Every bound in one place. |
| `errors.ts` | `TokenComparisonError` and its codes. |
| `assetInput.ts` | Request validation, identical-input rejection, classic-asset detection. |
| `window.ts` | `openWindow`, `isInsideWindow`, `isConsistentWindow`, `describeWindow`. |
| `ledgerClock.ts` | One Horizon read of the latest closed ledger. |
| `riskEvidence.ts` | Risk report → evidence items, through the saved-report redaction. |
| `workbenchCatalog.ts` | The selectable workbenches (no server dependency; the page reads it). |
| `workbenches.ts` | Adapters over the `stellar-holders` and `issuance-ledger` services. |
| `difference.ts` | Value differences and deltas. |
| `alignment.ts` | Key-based alignment and row typing. |
| `report.ts` | Pure derivation of the report from window + sides. |
| `concurrency.ts` | Bounded execution and per-read timeout. |
| `service.ts` | `compareTokens(request, deps?)`. |
| `savedComparison.ts` | Save, verify and read a comparison as a saved report. |

`frontend/src/components/research/token-comparison/`:
`TokenComparisonWorkspace`, `AssetPairForm`, `ComparisonResult`,
`WindowStatement`, `SideSummary`, `EvidenceTable`, `SaveComparison`,
`SavedComparisonView`.

## Entry points

- Page: `/insights/token-comparison` (`?left=&right=&leftChain=&rightChain=&workbenches=` pre-fill the form; nothing runs until it is submitted)
- API: `POST /api/insights/token-comparison`, `POST /api/insights/token-comparison/snapshots`
- Permalink: `/snapshots/<id>`
- Link: "Compare this asset with another one" on `RiskSnapshotActions`

## Accessibility

- The evidence is a real table: caption, column headers, a row header per
  item, a header row per group.
- A difference is never colour alone: each row has a text label ("Different",
  "Only on left", "Not comparable", …), an icon, and a left border; the type is
  also exposed as `data-difference`.
- Loading, error and empty states are announced through the shared
  `LiveRegion`; each side reports its own failures.
- The table scrolls horizontally inside its own container below its minimum
  width; side summaries and the form stack to one column.

## Limitations

- The window bounds *when evidence was observed*. It cannot make a provider
  answer for a past instant, and a source that does not stamp its own check
  time is placed by the report's generation time.
- Classic asset codes are upper-cased, as the risk report does.
- Workbenches cover classic Stellar assets only; an EVM or Soroban asset is
  compared on the risk report alone.
- The comparison describes differences. It does not rank the assets or advise.
