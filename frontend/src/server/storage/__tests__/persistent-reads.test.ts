import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Client } from "pg";

vi.mock("server-only", () => ({}));
import {
  addWatchlistEntry,
  createAgentRunRecord,
  createAlert,
  createTransactionRecord,
  getAgentRunRecord,
  getTransactionRecord,
  listAgentRunRecords,
  listAlertRules,
  listAlerts,
  listTransactionRecords,
  listWatchlistEntries,
  resetMemoryStorageForTests,
  upsertAlertRule,
} from "@/server/storage";
import { resetPostgresStorageAdapterForTests } from "@/server/storage/postgresAdapter";

const WALLET = "0xstorage466wallet";
const POSTGRES_URL =
  process.env.STORAGE_TEST_DATABASE_URL ??
  process.env.DATABASE_URL ??
  "postgres://caner@127.0.0.1:5432/golden_raccoon_test";

const DURABLE_TABLES = [
  "alert_deliveries",
  "alerts",
  "alert_observations",
  "alert_rules",
  "transaction_observations",
  "transaction_lifecycle_events",
  "transactions",
  "watchlist_scan_runs",
  "discovery_alerts",
  "watchlist_entries",
  "recommendations",
  "agent_runs",
  "notification_preferences",
];

function clearDatabaseEnv() {
  delete process.env.DATABASE_URL;
  delete process.env.POSTGRES_URL;
  delete process.env.SUPABASE_DB_URL;
}

function resetStorageProcess() {
  resetMemoryStorageForTests();
  resetPostgresStorageAdapterForTests();
}

async function seedContractRecords() {
  const rule = await upsertAlertRule({
    id: "rule_storage_466",
    walletAddress: WALLET,
    triggerType: "critical_risk",
    threshold: 75,
    hysteresis: 5,
    cooldownMinutes: 30,
    direction: "high_is_bad",
    severity: "critical",
    enabled: true,
    createdAt: "2026-12-22T00:00:00.000Z",
    updatedAt: "2026-12-22T00:00:00.000Z",
  });

  const alert = await createAlert({
    walletAddress: WALLET,
    ruleId: rule.id,
    triggerType: "critical_risk",
    observationKey: "onchain:466",
    status: "triggered",
    severity: "critical",
    message: "Persistent read fixture",
    beforeValue: 40,
    afterValue: 90,
    evidenceBefore: {
      runId: "run_before",
      agent: "onchain",
      label: "before",
      detail: "baseline",
      sourceLabels: ["fixture"],
    },
    evidenceAfter: {
      runId: "run_after",
      agent: "onchain",
      label: "after",
      detail: "trigger",
      sourceLabels: ["fixture"],
    },
    evidenceData: {
      runId: "run_after",
      observationId: "obs_466",
      sourceSnapshotHashAfter: "hash_after",
      evidenceAfterObservationId: "obs_466",
      evidenceAfterHash: "hash_after",
      deteriorationObservationIds: [],
    },
  });

  const { entry } = await addWatchlistEntry({
    walletAddress: WALLET,
    identityKey: "base:0xtoken466",
    chain: "base",
    network: "base",
    contractAddress: "0xtoken466",
    symbol: "FIX",
    source: "manual_watchlist",
  });

  const run = await createAgentRunRecord({
    walletAddress: WALLET,
    mode: "token_scan",
    inputSnapshot: { token: "FIX" },
    targetToken: { symbol: "FIX", chain: "base" },
    results: [],
  });

  const tx = await createTransactionRecord({
    hash: "0x4664664664664664664664664664664664664664664664664664664664664664",
    chainFamily: "evm",
    network: "base",
    walletAddress: WALLET,
    type: "swap",
    asset: "USDC",
    valueUsd: 25,
  });

  return { rule, alert, entry, run, tx };
}

async function expectContractVisible(ids: Awaited<ReturnType<typeof seedContractRecords>>) {
  expect((await listAlertRules(WALLET)).some((rule) => rule.id === ids.rule.id)).toBe(true);
  expect((await listAlerts(WALLET)).some((alert) => alert.id === ids.alert.id)).toBe(true);
  expect((await listWatchlistEntries(WALLET)).some((entry) => entry.id === ids.entry.id)).toBe(true);
  expect(await getAgentRunRecord(ids.run.id)).toMatchObject({ id: ids.run.id, walletAddress: WALLET });
  expect((await listAgentRunRecords(WALLET)).some((run) => run.id === ids.run.id)).toBe(true);
  expect(await getTransactionRecord(ids.tx.hash)).toMatchObject({ hash: ids.tx.hash, walletAddress: WALLET });
  expect((await listTransactionRecords(WALLET)).some((tx) => tx.hash === ids.tx.hash)).toBe(true);
}

describe("storage contract: memory mode", () => {
  beforeEach(() => {
    clearDatabaseEnv();
    resetStorageProcess();
  });

  afterEach(() => {
    clearDatabaseEnv();
    resetStorageProcess();
  });

  it("reads and writes without a database configured", async () => {
    const ids = await seedContractRecords();
    await expectContractVisible(ids);
  });

  it("drops process memory when the instance restarts", async () => {
    const ids = await seedContractRecords();
    resetMemoryStorageForTests();
    expect(await listAlertRules(WALLET)).toEqual([]);
    expect(await getAgentRunRecord(ids.run.id)).toBeUndefined();
    expect(await getTransactionRecord(ids.tx.hash)).toBeUndefined();
  });
});

const postgresAvailable = await canConnect(POSTGRES_URL);

describe.skipIf(!postgresAvailable)("storage contract: postgres source of truth", () => {
  beforeEach(async () => {
    clearDatabaseEnv();
    process.env.DATABASE_URL = POSTGRES_URL;
    resetStorageProcess();
    await truncateDurableTables();
  });

  afterEach(() => {
    clearDatabaseEnv();
    resetStorageProcess();
  });

  it("keeps writes visible after process memory is cleared", async () => {
    const ids = await seedContractRecords();
    resetMemoryStorageForTests();
    await expectContractVisible(ids);
  });

  it("fails closed when Postgres is configured but unreachable", async () => {
    clearDatabaseEnv();
    process.env.DATABASE_URL = "postgres://invalid:invalid@127.0.0.1:1/missing";
    resetStorageProcess();
    await expect(listWatchlistEntries(WALLET)).rejects.toThrow(/unavailable/i);
  });
});

async function canConnect(connectionString: string) {
  const client = new Client({ connectionString });
  try {
    await client.connect();
    await client.query("SELECT 1");
    return true;
  } catch {
    return false;
  } finally {
    await client.end().catch(() => undefined);
  }
}

async function truncateDurableTables() {
  const client = new Client({ connectionString: POSTGRES_URL });
  await client.connect();
  try {
    // Schema is applied by the adapter on first connect; create the
    // tables first so TRUNCATE is valid on a fresh test database.
    const { ensureStorageReady } = await import("@/server/storage");
    await ensureStorageReady();
    await client.query(`TRUNCATE ${DURABLE_TABLES.join(", ")} RESTART IDENTITY CASCADE`);
  } finally {
    await client.end();
  }
}
