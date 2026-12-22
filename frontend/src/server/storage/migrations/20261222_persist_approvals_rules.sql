-- Issue #467: persist approvals, user rules and recommendations.
--
-- Additive and backfill-free. Empty tables are valid. Existing rows stay
-- in place. Safe to run repeatedly.
--
-- RLS is enabled with no public policies, matching the rest of the
-- storage contract: the server connects with a privileged role.

begin;

create table if not exists recommendations (
  id text primary key default gen_random_uuid()::text,
  run_id text,
  wallet_address text not null,
  chain_family text not null default 'evm' check (chain_family in ('evm', 'stellar')),
  network text,
  action text not null,
  decision_score integer not null,
  confidence numeric not null,
  summary text not null,
  decision_explanation jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists approvals (
  id text primary key default gen_random_uuid()::text,
  wallet_address text not null,
  decision_id text,
  tx_hash text not null,
  chain_family text not null default 'evm' check (chain_family in ('evm', 'stellar')),
  network text,
  action text,
  asset text,
  value_usd numeric,
  status text not null default 'confirmed',
  auto_executed boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists user_rules (
  id uuid primary key default gen_random_uuid(),
  wallet_address text not null unique,
  chain_family text not null default 'evm' check (chain_family in ('evm', 'stellar')),
  network text,
  max_risk_score integer not null,
  max_trade_percent numeric not null,
  max_meme_exposure_percent numeric not null,
  max_daily_transaction_value_usd numeric not null default 1000,
  max_slippage_bps integer not null default 100,
  min_stable_reserve_percent numeric,
  allowed_chains jsonb not null default '[]'::jsonb,
  blocked_tokens jsonb not null default '[]'::jsonb,
  blocked_issuers jsonb not null default '[]'::jsonb,
  blocked_categories jsonb not null default '[]'::jsonb,
  allowed_actions jsonb not null default '[]'::jsonb,
  auto_execute boolean not null default false,
  version integer not null default 1,
  created_at timestamptz not null default now()
);

alter table recommendations add column if not exists chain_family text;
alter table recommendations add column if not exists network text;
alter table approvals add column if not exists chain_family text;
alter table user_rules add column if not exists chain_family text;
alter table user_rules add column if not exists network text;
alter table user_rules add column if not exists min_stable_reserve_percent numeric;
alter table user_rules add column if not exists blocked_issuers jsonb not null default '[]'::jsonb;
alter table user_rules add column if not exists blocked_categories jsonb not null default '[]'::jsonb;
alter table user_rules add column if not exists version integer not null default 1;

alter table recommendations alter column id drop default;
alter table recommendations alter column id type text using id::text;
alter table recommendations alter column id set default gen_random_uuid()::text;
alter table recommendations drop constraint if exists recommendations_run_id_fkey;
alter table recommendations alter column run_id type text using run_id::text;

alter table approvals alter column id drop default;
alter table approvals alter column id type text using id::text;
alter table approvals alter column id set default gen_random_uuid()::text;

create index if not exists recommendations_wallet_created_idx on recommendations(wallet_address, created_at desc);
create index if not exists approvals_wallet_created_idx on approvals(wallet_address, created_at desc);
create index if not exists user_rules_wallet_idx on user_rules(wallet_address);

alter table recommendations enable row level security;
alter table approvals enable row level security;
alter table user_rules enable row level security;

commit;
