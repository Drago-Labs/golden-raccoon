<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://img.shields.io/badge/Golden%20Raccoon-🦝-f59e0b?style=for-the-badge&labelColor=1a1a2e&color=f59e0b">
  <img alt="Golden Raccoon" src="https://img.shields.io/badge/Golden%20Raccoon-🦝-f59e0b?style=for-the-badge&labelColor=white&color=f59e0b">
</picture>

# Golden Raccoon 🦝

**Web3 risk intelligence — understand any token before you trade.**

<p>
  <img alt="Golden Raccoon home" src="docs/screenshots/home.png" width="720" />
</p>
<p>
  <img alt="AI Risk Report for a Base USDC scan" src="docs/screenshots/scan.png" width="720" />
</p>
<p>
  <img alt="Insights workbench catalogue" src="docs/screenshots/insights.png" width="720" />
</p>
<p>
  <img alt="Portfolio dashboard" src="docs/screenshots/dashboard.png" width="720" />
</p>

Golden Raccoon is an open-source, approval-only risk-intelligence platform that
analyses blockchain tokens across **EVM** and **Stellar** networks. Enter a
contract address, asset identifier, or DexScreener link and receive a structured
AI Risk Report with scores, evidence, and suggested actions — **no financial
advice, just data-driven signals.**

👉 **[Live demo](https://golden-raccoon.vercel.app)** (testnet) — try it without
setting up a local environment.

| Feature | Status |
|---------|--------|
| Token contract / DexScreener analysis | ✅ V1 |
| AI Risk Report (buy risk %, confidence, verdict) | ✅ V1 |
| Onchain / Social / News / Portfolio agents | ✅ V1 |
| Deterministic Decision Agent | ✅ V1 |
| Approval-only execution preview | ✅ V1 |
| Real quote providers (Horizon, DexScreener) | ✅ V2 |
| Stellar trustline + swap parity | ✅ V2 |
| Risk Registry contract (Soroban) | ✅ V2 |
| Postgres / optional Supabase persistent storage | ✅ V2 (memory default when no database URL is set) |
| User rules and strategy configuration | ✅ V2 |
| History, watchlist, discovery and alerts | ✅ V2 / V3 |
| Semi-auto execution | 🔄 V3 (authorization exists; default remains approval-only) |

---

## Quick start

```sh
# Prerequisites: Node.js 22+, npm 10+, Rust 1.84+
git clone https://github.com/Drago-Labs/golden-raccoon.git
cd golden-raccoon

npm install
npm install --prefix frontend
cp .env.example frontend/.env.local
npm run quality:gate         # ✔ local gate must pass
```

Open [http://localhost:3000](http://localhost:3000) to see the application.

> **Note:** The quality gate may report warnings about missing environment
> variables on first run. This is expected — fill in your `.env.local` values
> and re-run. See [`.env.example`](./.env.example) for all required variables.

> **Full setup instructions** — including Rust toolchain, Stellar CLI, and
> Soroban contract build — are in [CONTRIBUTING.md](CONTRIBUTING.md).

---

## Architecture

```
frontend/  (Next.js App Router)
├── server/       — Server-only agent pipeline & provider adapters
│   ├── agents/   — Portfolio, News, Social, Onchain, Decision, Execution
│   ├── providers/— Quote, portfolio, onchain data adapters
│   ├── stellar/  — Stellar swap, trustline, risk registry
│   ├── storage/  — Memory (default) or Supabase adapter
│   └── x402/     — Premium deep scan payment guards
├── app/          — Pages + API routes
└── components/   — React UI components

soroban/  (Rust Soroban contracts)
└── contracts/risk-registry/ — Non-custodial publication registry

backend/contracts/  (EVM Solidity contracts)
└── GoldRaccoonVault.sol — Audit-log vault (prototype)
```

### Local Development

For information on how to bootstrap and run Golden Raccoon locally, please see [Local Development](docs/LOCAL_DEVELOPMENT.md).

### Agent pipeline

```
Input → [Onchain] → [Social] → [News] → [Portfolio*] → [Decision] → [Execution]
           ↓           ↓          ↓           ↓              ↓             ↓
        Contract    Twitter/  News RSS   Wallet         Deterministic   Approval-only
        security    website   feeds      exposure        verdict         trade plan
        + liquidity signals               (optional)
```

\* Portfolio agent requires a connected wallet; otherwise it is skipped.

## Supported chains

### EVM

Ethereum, Base, BSC, Arbitrum, Polygon, Optimism, Avalanche, Linea, Scroll,
zkSync Era, opBNB, Mantle, Blast, Fantom, Gnosis, Celo, Moonbeam, Moonriver,
Berachain, Sonic, Unichain, World Chain, Monad, Plasma, GOAT Network

- **Quote provider:** DexScreener (V2, public API)
- **Transaction model:** User-wallet-signed EIP-1559 txs

### Stellar

Stellar Testnet, Stellar Pubnet

- **Quote provider:** Horizon path-finding (V2, official Stellar API)
- **Transaction model:** User-wallet-signed classic ops / Soroban
- **Contract:** Risk Registry (Soroban, testnet + pubnet)

---

## Key design constraints

### 🚫 No auto-execute

Golden Raccoon never signs or sends transactions on behalf of a user. Every
blockchain action requires explicit user approval through their connected
wallet. Auto-execute is disabled at every level — code, policy, and deployment.

### 🔒 Server never holds keys

The server has no access to user private keys. It prepares, previews, and
verifies transactions — the user always owns the signature.

### 📊 Deterministic decision engine

Agent scores are computed deterministically from available data sources. There
is no LLM / AI-generated output in the agent pipeline. Every score is
traceable to a specific factor and source.

### ⚠️ Not financial advice

Risk scores, verdicts, and suggested actions are **informational indicators**
based on available onchain, social, and news data. They do not constitute
financial, investment, or legal advice. Always do your own research.

---

## Product status

### V1 — Complete ✅

- Token contract / DexScreener input analysis
- AI Risk Report with buy risk %, confidence, verdict
- 5 agent pipeline (Onchain, Social, News, Portfolio, Decision)
- Deterministic scoring with factor breakdown
- Approval-only execution preview
- No mock data in production mode
- Multi-EVM chain support

### V2 — Complete ✅

- [x] Real quote adapters (Stellar Horizon + EVM DexScreener)
- [x] Stellar trustline creation and swap parity
- [x] Soroban Risk Registry contract hardening
- [x] Persistent storage adapter (Postgres, with optional Supabase; in-memory store remains the default without a database URL)
- [x] User rules / strategy configuration (`/strategy`)
- [x] History and watchlist pages (`/history`, `/watchlist`)

### V3 — In progress 🔄

- [ ] Policy vault contract (EVM + Soroban) — not present in this tree
- [ ] Semi-auto execution (within user limits) — authorization and sandbox exist; production execution stays approval-only and auto-mode flags default to off
- [x] Discovery agent (new pair monitoring) (`/discovery`)
- [x] Alert system (risk changes, liquidity events) (`/alerts`)

Workbench catalogue: [docs/features/README.md](docs/features/README.md).

---

## Commands

| Command | Description |
|---------|-------------|
| `npm run quality:gate` | Run all local checks (lint, TS, fixtures, config) |
| `npm run dev --prefix frontend` | Start Next.js dev server |
| `npm run lint --prefix frontend` | Lint frontend code |
| `cargo test --manifest-path soroban/Cargo.toml` | Run Soroban contract tests |
| `npm run deploy:check --prefix frontend` | Run deploy readiness checks |

---

## Environment variables

See [`.env.example`](./.env.example) for all required and optional variables.
**Never commit a `.env` file or expose provider credentials.**

Key variables:

| Variable | Required for |
|----------|-------------|
| `GOAT_RPC_URL` | GOAT chain portfolio |
| `GOPLUS_API_KEY` | Token security checks |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | WalletConnect |
| `STELLAR_RPC_URL` | Soroban interactions |
| `X402_PAY_TO` | Premium deep scan |

---

## Security

- **Report vulnerabilities:** See [SECURITY.md](SECURITY.md)
- **Code of conduct:** See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
- **Contributing:** See [CONTRIBUTING.md](CONTRIBUTING.md)

---

## License

[MIT](LICENSE) © 2026 Drago Labs

### Workbench controls

Apply `db/migrations/0002_workbench_changes.sql` to a shared Postgres database. Set `WORKBENCH_DATABASE_URL` to that database and configure `WORKBENCH_OPERATOR_TOKEN` with a secret of at least 24 bytes. In **Operations → Workbench controls**, enter the token, load the current states, select a workbench and save its new state with a reason. New requests read the saved state. Disabled API requests receive HTTP 503 with `workbench_disabled`. The recent changes list shows the stored state changes and their reasons.

With no workbench database configured, workbenches keep their existing enabled state. If a configured database becomes unavailable, requests to workbenches receive an unavailable response until it recovers.
