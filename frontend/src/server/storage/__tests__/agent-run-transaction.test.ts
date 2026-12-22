import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Client } from "pg";
import type { AgentResult } from "@/server/types";
import type { AgentRunInsert } from "@/server/storage/adapters/types";
import {
  CREATE_AGENT_RUN_RPC,
  agentRunChildRows,
  agentRunToRow,
  rebuildAgentRunRecord,
} from "@/server/storage/agentRunRecords";

vi.mock("server-only", () => ({}));

const POSTGRES_URL =
  process.env.STORAGE_TEST_DATABASE_URL ??
  process.env.DATABASE_URL ??
  "postgres://caner@127.0.0.1:5432/golden_raccoon_468_test";

const MIGRATION_PATH = path.join(
  process.cwd(),
  "src/server/storage/migrations/20261222_agent_run_transaction.sql",
);

// Pre-#468 contract: uuid ids and JSONB-only result payloads. The migration
// under test widens those ids and installs the transactional RPC.
const PRE_MIGRATION_SCHEMA = `
create extension if not exists pgcrypto;

create table if not exists agent_runs (
  id uuid primary key default gen_random_uuid(),
  wallet_address text not null,
  mode text,
  input_snapshot jsonb not null default '{}'::jsonb,
  target_symbol text,
  target_name text,
  target_address text,
  target_chain text,
  target_token_data jsonb,
  status text not null,
  recommendation text not null,
  decision_score integer not null,
  confidence numeric not null,
  summary text not null,
  source_statuses jsonb not null default '[]'::jsonb,
  user_action text not null default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists agent_results (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references agent_runs(id) on delete cascade,
  agent text not null,
  status text not null,
  risk_score integer not null,
  risk_level text not null,
  verdict text not null,
  summary text not null,
  findings jsonb not null default '[]'::jsonb,
  sources jsonb not null default '[]'::jsonb,
  data_quality jsonb not null default '{}'::jsonb,
  confidence numeric not null,
  recommended_action text not null,
  blocking_reasons jsonb not null default '[]'::jsonb,
  missing_data jsonb not null default '[]'::jsonb,
  raw_signals jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists source_snapshots (
  id uuid primary key default gen_random_uuid(),
  run_id uuid references agent_runs(id) on delete cascade,
  result_id uuid references agent_results(id) on delete cascade,
  agent text not null,
  label text not null,
  url text,
  status text not null,
  checked_at timestamptz,
  latency_ms integer,
  reliability numeric,
  error text,
  raw jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists recommendations (
  id uuid primary key default gen_random_uuid(),
  run_id uuid references agent_runs(id) on delete set null,
  wallet_address text not null,
  action text not null,
  decision_score integer not null,
  confidence numeric not null,
  summary text not null,
  created_at timestamptz not null default now()
);

create table if not exists watchlist_entries (
  id text primary key,
  wallet_address text not null,
  identity_key text not null,
  source text not null,
  created_at timestamptz not null default now()
);

create table if not exists watchlist_scan_runs (
  id text primary key,
  entry_id text not null references watchlist_entries(id) on delete cascade,
  wallet_address text not null,
  identity_key text not null,
  agent_run_id uuid references agent_runs(id) on delete set null,
  classification text not null,
  confidence numeric not null,
  score integer not null,
  status text not null,
  scanned_at timestamptz not null default now()
);
`;

function sampleResult(overrides: Partial<AgentResult> = {}): AgentResult {
  return {
    agent: "onchain",
    status: "complete",
    riskScore: 41,
    score: 37,
    riskLevel: "medium",
    verdict: "Hold",
    summary: "Liquidity looks stable.",
    findings: [{ label: "Liquidity", severity: "medium", detail: "Pool depth is adequate." }],
    sources: [
      {
        label: "Horizon",
        url: "https://horizon.stellar.org",
        status: "connected",
        checkedAt: "2026-12-22T08:00:00.000Z",
        latencyMs: 42,
        reliability: 0.91,
      },
    ],
    dataQuality: {
      mode: "live",
      connectedSources: 1,
      unavailableSources: 0,
      mockSources: 0,
      sourceCount: 1,
      reliability: 0.91,
      detail: "Horizon responded.",
    },
    confidence: 0.82,
    recommendedAction: "hold",
    blockingReasons: [],
    missingData: [],
    rawSignals: { liquidityUsd: 12000 },
    createdAt: "2026-12-22T08:00:00.000Z",
    ...overrides,
  };
}

function sampleInsert(id: string, results: AgentResult[] = [sampleResult()]): AgentRunInsert {
  return {
    id,
    walletAddress: "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
    mode: "token_scan",
    targetToken: { symbol: "USDC", name: "USD Coin", tokenAddress: "USDC:GISSUER", chain: "stellar" },
    status: "completed",
    recommendation: "hold",
    decisionScore: 37,
    confidence: 0.82,
    summary: "Hold the current position.",
    results,
    sourceStatuses: [{ agent: "onchain", connected: 1, unavailable: 0, mock: 0 }],
    inputSnapshot: { network: "stellar-pubnet" },
    userAction: "pending",
    createdAt: "2026-12-22T08:00:01.000Z",
  };
}

describe("agent run rebuild", () => {
  it("rebuilds AgentRunRecord from normalised result and snapshot rows", () => {
    const insert = sampleInsert("run_rebuild");
    const children = agentRunChildRows(insert);
    const rebuilt = rebuildAgentRunRecord(
      agentRunToRow(insert),
      children.results,
      children.snapshots,
    );

    expect(rebuilt.id).toBe("run_rebuild");
    expect(rebuilt.results).toHaveLength(1);
    expect(rebuilt.results[0]?.score).toBe(37);
    expect(rebuilt.results[0]?.riskScore).toBe(41);
    expect(rebuilt.results[0]?.sources[0]?.label).toBe("Horizon");
    expect(rebuilt.targetToken?.symbol).toBe("USDC");
    expect(rebuilt.inputSnapshot.network).toBe("stellar-pubnet");
  });

  it("loads existing JSONB-only rows when no child tables are present", () => {
    const legacyResult = sampleResult({ agent: "decision", summary: "Legacy decision." });
    const rebuilt = rebuildAgentRunRecord({
      id: "run_legacy",
      wallet_address: "0xabc",
      mode: "portfolio_review",
      status: "completed",
      recommendation: "watch",
      decision_score: 22,
      confidence: 0.5,
      summary: "Legacy JSONB run",
      source_statuses: [],
      user_action: "pending",
      created_at: "2026-01-01T00:00:00.000Z",
      input_snapshot: { resultSnapshots: [legacyResult] },
    });

    expect(rebuilt.id).toBe("run_legacy");
    expect(rebuilt.results).toEqual([legacyResult]);
    expect(rebuilt.summary).toBe("Legacy JSONB run");
  });
});

const postgresAvailable = await canConnect(POSTGRES_URL);

describe.skipIf(!postgresAvailable)("agent run transaction", () => {
  let client: Client;

  beforeAll(async () => {
    client = new Client({ connectionString: POSTGRES_URL });
    await client.connect();
    await client.query("drop schema if exists public cascade");
    await client.query("create schema public");
    await client.query(PRE_MIGRATION_SCHEMA);
    await client.query(readFileSync(MIGRATION_PATH, "utf8"));
  });

  afterAll(async () => {
    await client?.end().catch(() => undefined);
  });

  it("writes the run, results and snapshots together and rebuilds the same record", async () => {
    const insert = sampleInsert("run_ok");
    await persistRun(client, insert);

    const stored = await loadRun(client, "run_ok");
    expect(stored?.results[0]?.summary).toBe("Liquidity looks stable.");
    expect(stored?.results[0]?.sources[0]?.url).toBe("https://horizon.stellar.org");

    const counts = await countChildren(client, "run_ok");
    expect(counts.results).toBe(1);
    expect(counts.snapshots).toBe(1);
  });

  it("rolls back the run when a result insert fails", async () => {
    const insert = sampleInsert("run_fail_result");
    const children = agentRunChildRows(insert);
    const brokenResults = children.results.map((row, index) =>
      index === 0 ? { ...row, agent: null } : row,
    );

    await expect(persistPayload(client, agentRunToRow(insert), brokenResults, children.snapshots)).rejects.toThrow();

    expect(await loadRun(client, "run_fail_result")).toBeNull();
    expect(await countChildren(client, "run_fail_result")).toEqual({ results: 0, snapshots: 0 });
  });

  it("rolls back the run when a snapshot insert fails", async () => {
    const insert = sampleInsert("run_fail_snapshot", [
      sampleResult(),
      sampleResult({ agent: "news", summary: "News is quiet." }),
    ]);
    const children = agentRunChildRows(insert);
    const brokenSnapshots = children.snapshots.map((row, index) =>
      index === 0 ? { ...row, label: null } : row,
    );

    await expect(
      persistPayload(client, agentRunToRow(insert), children.results, brokenSnapshots),
    ).rejects.toThrow();

    expect(await loadRun(client, "run_fail_snapshot")).toBeNull();
    expect(await countChildren(client, "run_fail_snapshot")).toEqual({ results: 0, snapshots: 0 });
    const leftoverResults = await client.query("select id from agent_results where run_id = $1", [
      "run_fail_snapshot",
    ]);
    expect(leftoverResults.rowCount).toBe(0);
  });

  it("loads a pre-migration JSONB-only agent_runs row", async () => {
    const legacyResult = sampleResult({ agent: "decision", summary: "Stored only as JSONB." });
    await client.query(
      `insert into agent_runs (
         id, wallet_address, mode, input_snapshot, status, recommendation,
         decision_score, confidence, summary, source_statuses, user_action, created_at
       ) values ($1,$2,$3,$4::jsonb,$5,$6,$7,$8,$9,$10::jsonb,$11,$12)`,
      [
        "run_jsonb_only",
        "0xlegacy",
        "portfolio_review",
        JSON.stringify({ resultSnapshots: [legacyResult] }),
        "completed",
        "watch",
        18,
        0.4,
        "Legacy row",
        "[]",
        "pending",
        "2026-01-02T00:00:00.000Z",
      ],
    );

    const stored = await loadRun(client, "run_jsonb_only");
    expect(stored?.results[0]?.summary).toBe("Stored only as JSONB.");
    expect(await countChildren(client, "run_jsonb_only")).toEqual({ results: 0, snapshots: 0 });
  });
});

async function persistRun(client: Client, insert: AgentRunInsert) {
  const children = agentRunChildRows(insert);
  await persistPayload(client, agentRunToRow(insert), children.results, children.snapshots);
}

async function persistPayload(
  client: Client,
  run: Record<string, unknown>,
  results: Record<string, unknown>[],
  snapshots: Record<string, unknown>[],
) {
  await client.query(`select ${CREATE_AGENT_RUN_RPC}($1::jsonb, $2::jsonb, $3::jsonb)`, [
    JSON.stringify(run),
    JSON.stringify(results),
    JSON.stringify(snapshots),
  ]);
}

async function loadRun(client: Client, id: string) {
  const run = await client.query("select * from agent_runs where id = $1", [id]);
  if (!run.rows[0]) return null;
  const results = await client.query("select * from agent_results where run_id = $1 order by sort_index", [id]);
  const snapshots = await client.query(
    "select * from source_snapshots where run_id = $1 order by sort_index",
    [id],
  );
  return rebuildAgentRunRecord(run.rows[0], results.rows, snapshots.rows);
}

async function countChildren(client: Client, runId: string) {
  const results = await client.query("select count(*)::int as n from agent_results where run_id = $1", [runId]);
  const snapshots = await client.query("select count(*)::int as n from source_snapshots where run_id = $1", [
    runId,
  ]);
  return { results: results.rows[0].n as number, snapshots: snapshots.rows[0].n as number };
}

async function canConnect(connectionString: string) {
  const probe = new Client({ connectionString });
  try {
    await probe.connect();
    await probe.query("select 1");
    return true;
  } catch {
    return false;
  } finally {
    await probe.end().catch(() => undefined);
  }
}
