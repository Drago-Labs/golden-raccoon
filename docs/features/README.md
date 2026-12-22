# Feature catalogue

This catalogue is generated from `frontend/src/lib/insights/registry.ts`.
Do not edit it by hand. From `frontend/`, run:

```sh
npx tsx --tsconfig tsconfig.json scripts/generate-feature-catalogue.ts
```

Registered workbenches: **91**.

## Accounts

| Workbench | Route | Chain | Status | Data sources |
|-----------|-------|-------|--------|--------------|
| Account data entries | `/insights/account-data-entries` | stellar | available | Horizon, Stellar RPC |
| Account lineage | `/insights/account-lineage` | stellar | available | Horizon, Stellar RPC |
| Account signer thresholds | `/insights/account-signers` | stellar | available | Horizon, Stellar RPC |
| Allowance inventory | `/insights/allowance-inventory` | evm | available | EVM RPC |
| Authority history | `/insights/authority-history` | evm | available | EVM RPC |
| Contract deployer history | `/insights/deployer-history` | evm | available | EVM RPC |
| EIP-7702 delegation inspector | `/insights/eoa-delegation` | evm | available | EVM RPC |
| Permit & domain inspector | `/insights/permit-inspector` | evm | available | EVM RPC |
| Privileged key inventory | `/insights/privileged-keys` | evm | available | EVM RPC |
| Proxy inspector | `/insights/proxy-inspector` | evm | available | EVM RPC |
| Safe inspector | `/insights/safe-inspector` | evm | available | EVM RPC |
| Sponsorship Map | `/insights/sponsorship-map` | stellar | available | Horizon, Stellar RPC |

## Assets

| Workbench | Route | Chain | Status | Data sources |
|-----------|-------|-------|--------|--------------|
| Circulating supply reconciliation | `/insights/circulating-supply` | multi | available | EVM RPC, Horizon |
| Claimable balances | `/insights/claimable-balances` | stellar | available | Horizon, Stellar RPC |
| Clawback History | `/insights/clawback-history` | stellar | available | Horizon, Stellar RPC |
| Holder dynamics | `/insights/holder-dynamics` | multi | available | EVM RPC, Horizon |
| Issuance ledger | `/insights/issuance-ledger` | stellar | available | Horizon, Stellar RPC |
| Issuer control inspector | `/insights/issuer-control` | stellar | available | Horizon, Stellar RPC |
| Metadata integrity | `/insights/metadata-integrity` | stellar | available | stellar.toml, Horizon |
| NFT metadata hosting & mutability | `/insights/nft-metadata` | evm | available | EVM RPC |
| SEP-41 token conformance | `/insights/sep41-conformance` | stellar | available | Horizon, Stellar RPC |
| Spam and dust review | `/insights/spam-dust-review` | multi | available | EVM RPC, Horizon |
| Stablecoin flows | `/insights/stablecoin-flows` | multi | available | EVM RPC, Horizon |
| Stellar holder distribution | `/insights/stellar-holders` | stellar | available | Horizon, Stellar RPC |
| Stellar.toml Health | `/insights/toml-health` | stellar | available | stellar.toml, Horizon |
| Vesting and unlock workbench | `/insights/vesting-unlock` | multi | available | EVM RPC, Horizon |

## Bridges

| Workbench | Route | Chain | Status | Data sources |
|-----------|-------|-------|--------|--------------|
| Bridge latency | `/insights/bridge-latency` | multi | available | Bridge observers, RPC |
| CCTP transfer tracker | `/insights/cctp-transfers` | multi | available | CCTP attestation, source/dest RPC, Horizon |

## Governance

| Workbench | Route | Chain | Status | Data sources |
|-----------|-------|-------|--------|--------------|
| Delegate participation | `/insights/delegate-participation` | evm | available | EVM RPC |
| DAO voting concentration | `/insights/governance-concentration` | evm | available | EVM RPC |
| Governance queue | `/insights/governance-queue` | evm | available | EVM RPC |
| Validator quorum map | `/insights/quorum-map` | stellar | available | Horizon, Stellar RPC |
| Vote execution reconciliation | `/insights/vote-execution` | evm | available | Snapshot GraphQL, EVM RPC |

## Liquidity

| Workbench | Route | Chain | Status | Data sources |
|-----------|-------|-------|--------|--------------|
| Allocation drift | `/insights/allocation-drift` | multi | available | EVM RPC, Horizon |
| CLMM positions | `/insights/clmm-positions` | evm | available | EVM RPC |
| EVM lending health | `/insights/evm-lending-health` | evm | available | EVM RPC |
| Liquidity depth workbench | `/insights/liquidity-depth` | evm | available | EVM RPC |
| LP token custody inspector | `/insights/lp-custody-inspector` | evm | available | EVM RPC |
| Path-payment inspector | `/insights/path-payment` | stellar | available | Horizon, Stellar RPC |
| Performance attribution | `/insights/performance-attribution` | multi | available | EVM RPC, Horizon |
| Pool Share Returns | `/insights/pool-share-returns` | stellar | available | Horizon, Stellar RPC |
| Soroban pool history | `/insights/soroban-pool-history` | stellar | available | Horizon, Stellar RPC |
| ERC-4626 vault accounting | `/insights/vault-accounting` | evm | available | EVM RPC |
| Venue timeline | `/insights/venue-timeline` | multi | available | EVM RPC, Horizon |
| Wash volume | `/insights/wash-volume` | evm | available | EVM RPC |

## Network

| Workbench | Route | Chain | Status | Data sources |
|-----------|-------|-------|--------|--------------|
| Balance reconciliation | `/insights/balance-reconciliation` | stellar | available | Horizon, Stellar RPC |
| Counterparty Flows | `/insights/counterparty-flows` | stellar | available | Horizon, Stellar RPC |
| Execution preflight budget | `/insights/execution-preflight` | multi | available | EVM RPC, Horizon |
| Network fee analysis | `/insights/fee-analysis` | stellar | available | Horizon, Stellar RPC |
| Flash-loan protocol tracer | `/insights/flash-loan-trace` | evm | available | EVM RPC |
| Invocation Profile | `/insights/invocation-profile` | stellar | available | Horizon, Stellar RPC |
| Ledger capacity and fee surges | `/insights/network-congestion` | stellar | available | Horizon, Stellar RPC |
| Network settings | `/insights/network-settings` | stellar | available | Horizon, Stellar RPC |
| Reserve planner | `/insights/reserve-planner` | stellar | available | Horizon, Stellar RPC |
| Horizon and RPC consistency | `/insights/rpc-consistency` | stellar | available | Horizon, Stellar RPC |
| Soroban auth footprint | `/insights/soroban-auth-footprint` | stellar | available | Horizon, Stellar RPC |
| Storage lifetime | `/insights/storage-lifetime` | stellar | available | Horizon, Stellar RPC |
| Failed transaction diagnostics | `/insights/tx-failure-diagnostics` | stellar | available | Horizon, Stellar RPC |
| Transaction preconditions | `/insights/tx-preconditions` | stellar | available | Horizon, Stellar RPC |

## Operations

| Workbench | Route | Chain | Status | Data sources |
|-----------|-------|-------|--------|--------------|
| Alert rule lab | `/insights/alert-rule-lab` | multi | beta | Local workspace |
| Policy change tracker | `/insights/policy-changes` | multi | available | Published web evidence |
| Provider schema drift | `/insights/provider-schema-drift` | multi | operator | Operator probes |
| Watchlist collections | `/insights/watchlist-collections` | multi | available | Local workspace |

## Oracles

| Workbench | Route | Chain | Status | Data sources |
|-----------|-------|-------|--------|--------------|
| Oracle divergence workbench | `/insights/oracle-divergence` | evm | available | EVM RPC |
| Oracle staleness inspector | `/insights/oracle-staleness` | evm | available | EVM RPC |
| Peg deviation workspace | `/insights/peg-observations` | multi | available | EVM RPC, Horizon |
| Reserve attestation evidence workspace | `/insights/reserve-attestation` | multi | available | EVM RPC, Horizon |

## Research

| Workbench | Route | Chain | Status | Data sources |
|-----------|-------|-------|--------|--------------|
| Story lineage | `/insights/news-lineage` | multi | available | Published feeds |
| Regional news | `/insights/regional-news` | multi | available | Published feeds |
| Social pattern workbench | `/insights/social-coordination` | multi | available | Published feeds |

## Risk

| Workbench | Route | Chain | Status | Data sources |
|-----------|-------|-------|--------|--------------|
| Evidence coverage explorer | `/insights/evidence-coverage` | multi | available | EVM RPC, Horizon |
| Shared exposure map | `/insights/exposure-map` | multi | available | EVM RPC, Horizon |
| Merkle distributor claim verification | `/insights/merkle-claims` | evm | available | EVM RPC |
| Snapshot comparison | `/insights/report-comparison` | multi | available | EVM RPC, Horizon |
| Registry evidence verification | `/insights/registry-evidence` | stellar | available | Horizon, Stellar RPC |
| Risk explanation workbench | `/insights/risk-explanations` | multi | available | EVM RPC, Horizon |
| Saved run comparison | `/insights/run-comparison` | multi | beta | EVM RPC, Horizon |
| Score calibration report | `/insights/score-calibration` | multi | beta | EVM RPC, Horizon |
| Token comparison | `/insights/token-comparison` | multi | available | EVM RPC, Horizon, DexScreener |
| Treasury flows | `/insights/treasury-flows` | multi | available | EVM RPC, Horizon |

## Security

| Workbench | Route | Chain | Status | Data sources |
|-----------|-------|-------|--------|--------------|
| Audit coverage | `/insights/audit-coverage` | multi | available | Published audit reports, on-chain deployments |
| Channel continuity inspector | `/insights/channel-continuity` | multi | available | Published web evidence |
| Vulnerability disclosure programs | `/insights/disclosure-programs` | multi | available | Published web evidence |
| dApp domain look-alike check | `/insights/domain-lookalike` | multi | available | Published web evidence |
| Frontend integrity | `/insights/frontend-integrity` | multi | available | Published web evidence |
| Incident status evidence | `/insights/incident-status` | multi | available | Published web evidence |
| Package provenance inspector | `/insights/package-provenance` | multi | available | GitHub, package registries |
| Repository continuity | `/insights/repo-continuity` | multi | available | GitHub, package registries |
| Signing payload inspector | `/insights/signing-inspector` | multi | available | EVM RPC, Horizon |
| Verified bytecode | `/insights/source-bytecode` | evm | available | EVM RPC |
| Wasm Source Metadata | `/insights/wasm-source-meta` | stellar | available | Horizon, Stellar RPC |

