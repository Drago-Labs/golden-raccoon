import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Client } from "pg";
import { StrKey } from "@stellar/stellar-sdk";

vi.mock("server-only", () => ({}));

import {
  createApprovalRecord,
  createRecommendationRecord,
  ensureStorageReady,
  getUserRuleRecord,
  listApprovalRecords,
  listRecommendationRecords,
  resetMemoryStorageForTests,
  upsertUserRuleRecord,
} from "@/server/storage";
import {
  flushPostgresStorageMirrors,
  resetPostgresStorageAdapterForTests,
} from "@/server/storage/postgresAdapter";

const EVM_WALLET = "0xAaaaAAaaAaAaAaaAaAAAAAAAAaaaAaAaAaaAaaAa";
const EVM_OTHER = "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
const STELLAR_WALLET = StrKey.encodeEd25519PublicKey(Buffer.alloc(32, 7));
const STELLAR_OTHER = StrKey.encodeEd25519PublicKey(Buffer.alloc(32, 8));
const EVM_HASH = `0x${"ab".repeat(32)}`;
const STELLAR_HASH = "CD".repeat(32);
const POSTGRES_URL =
  process.env.STORAGE_TEST_DATABASE_URL ??
  process.env.DATABASE_URL ??
  "postgres://caner@127.0.0.1:5432/golden_raccoon_467_test";

function clearDatabaseEnv() {
  delete process.env.DATABASE_URL;
  delete process.env.POSTGRES_URL;
  delete process.env.SUPABASE_DB_URL;
}

function resetStorageProcess() {
  resetMemoryStorageForTests();
  resetPostgresStorageAdapterForTests();
}

async function seedWalletRecords(walletAddress: string, txHash: string, network: string) {
  const recommendation = await createRecommendationRecord({
    walletAddress,
    action: "hold",
    decisionScore: 42,
    confidence: 0.8,
    summary: `decision for ${walletAddress.slice(0, 8)}`,
  });
  const approval = createApprovalRecord({
    walletAddress,
    txHash,
    network,
    action: "prepare_transaction",
    asset: "USDC",
    valueUsd: 12,
  });
  const rule = upsertUserRuleRecord({
    walletAddress,
    maxRiskScore: 55,
    maxTradePercent: 10,
    maxMemeExposurePercent: 5,
    autoExecute: false,
    createdAt: new Date().toISOString(),
  });
  return { recommendation, approval, rule };
}

describe("persist approvals, rules and recommendations: memory", () => {
  beforeEach(() => {
    clearDatabaseEnv();
    resetStorageProcess();
  });

  afterEach(() => {
    clearDatabaseEnv();
    resetStorageProcess();
  });

  it("creates, updates and lists records per EVM wallet without leaking other wallets", async () => {
    const first = await seedWalletRecords(EVM_WALLET, EVM_HASH, "base");
    await seedWalletRecords(EVM_OTHER, `0x${"cd".repeat(32)}`, "base");

    expect((await listRecommendationRecords(EVM_WALLET.toLowerCase())).map((row) => row.id)).toEqual([first.recommendation.id]);
    expect(listApprovalRecords(EVM_WALLET).map((row) => row.id)).toEqual([first.approval.id]);
    expect(getUserRuleRecord(EVM_WALLET).maxRiskScore).toBe(55);

    const updated = upsertUserRuleRecord({
      ...getUserRuleRecord(EVM_WALLET),
      maxRiskScore: 33,
    });
    expect(updated.maxRiskScore).toBe(33);
    expect(updated.version).toBe(first.rule.version + 1);
    expect(getUserRuleRecord(EVM_OTHER).maxRiskScore).toBe(55);
  });

  it("keeps Stellar identifiers case-sensitive and isolated from EVM wallets", async () => {
    const stellar = await seedWalletRecords(STELLAR_WALLET, STELLAR_HASH, "stellar-pubnet");
    await seedWalletRecords(EVM_WALLET, EVM_HASH, "base");

    expect((await listRecommendationRecords(STELLAR_WALLET))[0]?.walletAddress).toBe(STELLAR_WALLET);
    expect(listApprovalRecords(STELLAR_WALLET)[0]?.txHash).toBe(STELLAR_HASH);
    expect(getUserRuleRecord(STELLAR_WALLET).walletAddress).toBe(STELLAR_WALLET);

    expect(await listRecommendationRecords(STELLAR_OTHER)).toEqual([]);
    expect(listApprovalRecords(STELLAR_OTHER)).toEqual([]);
    expect(listApprovalRecords(STELLAR_WALLET.toLowerCase())).toEqual([]);
    expect(getUserRuleRecord(STELLAR_WALLET).maxRiskScore).toBe(55);
    expect(stellar.approval.walletAddress).toBe(STELLAR_WALLET);
  });
});

const postgresAvailable = await canConnect(POSTGRES_URL);

describe.skipIf(!postgresAvailable)("persist approvals, rules and recommendations: postgres", () => {
  beforeEach(async () => {
    clearDatabaseEnv();
    process.env.DATABASE_URL = POSTGRES_URL;
    resetStorageProcess();
    await truncateDecisionTables();
    resetMemoryStorageForTests();
    resetPostgresStorageAdapterForTests();
    process.env.DATABASE_URL = POSTGRES_URL;
  });

  afterEach(() => {
    clearDatabaseEnv();
    resetStorageProcess();
  });

  it("hydrates empty tables without inventing rows", async () => {
    await ensureStorageReady();
    expect(await listRecommendationRecords()).toEqual([]);
    expect(listApprovalRecords()).toEqual([]);
    expect(getUserRuleRecord(EVM_WALLET).maxRiskScore).toBe(80);
  });

  it("survives a process restart for EVM and Stellar wallets", async () => {
    await ensureStorageReady();
    const evm = await seedWalletRecords(EVM_WALLET, EVM_HASH, "base");
    const stellar = await seedWalletRecords(STELLAR_WALLET, STELLAR_HASH, "stellar-pubnet");
    upsertUserRuleRecord({
      ...getUserRuleRecord(EVM_WALLET),
      maxRiskScore: 21,
    });
    await flushPostgresStorageMirrors();

    resetMemoryStorageForTests();
    resetPostgresStorageAdapterForTests();
    process.env.DATABASE_URL = POSTGRES_URL;
    await ensureStorageReady();

    expect((await listRecommendationRecords(EVM_WALLET)).some((row) => row.id === evm.recommendation.id)).toBe(true);
    expect(listApprovalRecords(EVM_WALLET).some((row) => row.id === evm.approval.id)).toBe(true);
    expect(getUserRuleRecord(EVM_WALLET).maxRiskScore).toBe(21);

    expect((await listRecommendationRecords(STELLAR_WALLET))[0]?.id).toBe(stellar.recommendation.id);
    expect(listApprovalRecords(STELLAR_WALLET)[0]?.walletAddress).toBe(STELLAR_WALLET);
    expect(getUserRuleRecord(STELLAR_WALLET).walletAddress).toBe(STELLAR_WALLET);
    expect(listApprovalRecords(STELLAR_OTHER)).toEqual([]);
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

async function truncateDecisionTables() {
  process.env.DATABASE_URL = POSTGRES_URL;
  await ensureStorageReady();
  const client = new Client({ connectionString: POSTGRES_URL });
  await client.connect();
  try {
    await client.query("TRUNCATE recommendations, approvals, user_rules RESTART IDENTITY CASCADE");
  } finally {
    await client.end();
  }
}
