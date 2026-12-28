import type {
  AgentResult,
  AgentRunRecord,
  Alert,
  AlertDelivery,
  AlertDeliveryChannel,
  AlertObservation,
  AlertRule,
  ChainFamily,
  DiscoveryAlert,
  RecommendationRecord,
  StorageCounts,
  StorageHealth,
  TransactionLifecycleEvent,
  TransactionLifecycleEventName,
  TransactionLifecycleStatus,
  TransactionObservation,
  TransactionRecord,
  UserApprovalRecord,
  UserRule,
  WatchlistEntry,
  WatchlistEntryInput,
  WatchlistScanRun,
  X402PaymentReceipt,
  AgentSource,
  AgentMissingData,
  DiscoveryClassification,
  RiskLevel,
  NotificationPreferences,
} from "@/server/types";
import { getDefaultRules } from "@/server/rules/defaultRules";
import { isTransactionHashForChain } from "@/lib/chainIdentity";
import { validateAgentResult } from "@/server/agents/schema";
import {
  getPostgresStorageAdapter,
  mirrorAlertDeliveryUpdate,
  mirrorAlertDeliveryWrite,
  mirrorAlertObservationWrite,
  mirrorAlertRuleWrite,
  mirrorAlertUpdate,
  mirrorAlertWrite,
  mirrorNotificationPreferencesDelete,
  mirrorNotificationPreferencesWrite,
  deleteWalletDataFromPg,
  exportWalletDataFromPg,
  pruneExpiredRecordsFromPg,
  mirrorTransactionLifecycleEvent,
  mirrorTransactionRecord,
  mirrorWatchlistEntryDeletion,
  mirrorWatchlistEntryLatestScanUpdate,
  mirrorWatchlistEntryWrite,
  mirrorWatchlistEntryWriteBulk,
  mirrorWatchlistScanRunWrite,
  mirrorRecommendationWrite,
  mirrorApprovalWrite,
  mirrorUserRuleWrite,
  canonicalWalletAddress,
  walletsMatch,
} from "@/server/storage/postgresAdapter";
export {
  authorizeAutoMode,
  closeAutoModeAuthorization,
  getAutoModeSnapshot,
  saveAutoModePolicy,
} from "@/server/autoMode/storage";

export {
  deleteWalletDataFromPg,
  exportWalletDataFromPg,
  pruneExpiredRecordsFromPg,
};
import { clearPortfolioCacheForWallet } from "@/server/stellar/portfolio";
import { invalidatePortfolioForWallet, invalidateWalletCache } from "@/server/cache";
import { resetDevEnvironment, seedDevEnvironment } from "./bootstrap";
import {
  ensurePersistentStorageReady,
  isPersistentStorageConfigured,
  persistentStore,
} from "@/server/storage/postgresStore";
import { invalidateStorageRequestCache, readThroughRequestCache } from "@/server/storage/requestCache";

export const devReset = resetDevEnvironment;
export const devSeed = seedDevEnvironment;

/**
 * Connection gate. When a Postgres/Supabase URL is configured, reads and
 * writes go to that adapter. Memory arrays remain the local/demo store.
 *
 * The gate uses a single bootPromise stored on globalThis: cold starts
 * kick off the connect; subsequent re-evaluations (HMR, route reloads)
 * await the same promise so connect runs at most once per process.
 */
  type GoldenRaccoonMemoryGlobal = typeof globalThis & {
  __goldenRaccoonAlertRules?: AlertRule[];
  __goldenRaccoonAlertObservations?: AlertObservation[];
  __goldenRaccoonAlerts?: Alert[];
  __goldenRaccoonAlertDeliveries?: AlertDelivery[];
  __goldenRaccoonNotificationPreferences?: NotificationPreferences[];
  __goldenRaccoonAgentRuns?: AgentRunRecord[];
  __goldenRaccoonRecommendations?: RecommendationRecord[];
  __goldenRaccoonTransactions?: TransactionRecord[];
  __goldenRaccoonTransactionEvents?: TransactionLifecycleEvent[];
  __goldenRaccoonTransactionObservations?: TransactionObservation[];
  __goldenRaccoonApprovals?: UserApprovalRecord[];
  __goldenRaccoonUserRules?: UserRule[];
  __goldenRaccoonX402PaymentReceipts?: X402PaymentReceipt[];
  __goldenRaccoonWatchlistEntries?: WatchlistEntry[];
  __goldenRaccoonWatchlistScanRuns?: WatchlistScanRun[];
  __goldenRaccoonDiscoveryAlerts?: DiscoveryAlert[];
  __goldenRaccoonHydrationStarted?: boolean;
  __goldenRaccoonHydrationPromise?: Promise<{ tried: boolean; hydrated: number; skipped: number; detail: string }>;
  __goldenRaccoonLastHydration?: { tried: boolean; hydrated: number; skipped: number; detail: string; at: string };
};

const memoryStore = globalThis as GoldenRaccoonMemoryGlobal;

export function ensureStorageReady(): Promise<{ tried: boolean; hydrated: number; skipped: number; detail: string }> {
  const store = memoryStore as GoldenRaccoonMemoryGlobal;

  if (store.__goldenRaccoonHydrationPromise) return store.__goldenRaccoonHydrationPromise;

  store.__goldenRaccoonHydrationStarted = true;
  store.__goldenRaccoonHydrationPromise = (async () => {
    const adapter = getPostgresStorageAdapter();

    if (!adapter.isConfigured()) {
      const result = { tried: false, hydrated: 0, skipped: 0, detail: "no DATABASE_URL configured" };
      store.__goldenRaccoonLastHydration = { ...result, at: new Date().toISOString() };

      return result;
    }

    try {
      const connected = await adapter.connect();
      if (!connected.ok) {
        const result = { tried: true, hydrated: 0, skipped: 0, detail: connected.detail };
        store.__goldenRaccoonLastHydration = { ...result, at: new Date().toISOString() };

        return result;
      }

      // Persistent reads serve #466 tables from Postgres. Hydration still
      // restores approvals, user rules and other memory-backed tables that
      // landed on main, so a cold start can see them.
      const [alertHydrate, txHydrate, watchlistHydrate, decisionHydrate] = await Promise.all([
        adapter.hydrateAlertTables({
          rules: getAlertRulesStore(),
          observations: getAlertObservationsStore(),
          alerts: getAlertsStore(),
          deliveries: getAlertDeliveriesStore(),
        }),
        adapter.hydrateTransactionTables({
          transactions: getTransactions(),
          events: getTransactionEvents(),
        }),
        adapter.hydrateWatchlistTables({
          entries: getWatchlistEntries(),
          scanRuns: getWatchlistScanRuns(),
        }),
        adapter.hydrateDecisionTables({
          recommendations: getRecommendations(),
          approvals: getApprovals(),
          userRules: getUserRules(),
        }),
      ]);
      const totalHydrated = alertHydrate.hydrated + txHydrate.hydrated + watchlistHydrate.hydrated + decisionHydrate.hydrated;
      const totalSkipped = alertHydrate.skipped + txHydrate.skipped + watchlistHydrate.skipped + decisionHydrate.skipped;
      const result = { tried: true, hydrated: totalHydrated, skipped: totalSkipped, detail: "postgres source of truth" };
      store.__goldenRaccoonLastHydration = { ...result, at: new Date().toISOString() };

      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const result = { tried: true, hydrated: 0, skipped: 0, detail: message };
      store.__goldenRaccoonLastHydration = { ...result, at: new Date().toISOString() };

      return result;
    }
  })();

  return store.__goldenRaccoonHydrationPromise;
}

export function getLastHydrationSummary() {
  return memoryStore.__goldenRaccoonLastHydration
    ? { ...memoryStore.__goldenRaccoonLastHydration }
    : null;
}

// Eager hydration on module init. Subsequent reads (SSR pages, API
// routes, fixtures) see the same globalThis.__goldenRaccoon* arrays
// already populated from SQL where available. Errors are absorbed by
// `ensureStorageReady()` and surfaced via `getStorageHealth()`.
void ensureStorageReady();

/**
 * Mirror alert-table writes to Postgres so the SQL contract in
 * `schema.sql` is actually populated. The in-memory store remains the
 * synchronous source of truth; mirror failures are surfaced via
 * `getStorageHealth()` and never block the caller.
 */
function mirrorAlertRuleWriteDeferred(input: AlertRule) {
  mirrorAlertRuleWrite(input);
}
function mirrorAlertObservationWriteDeferred(input: AlertObservation) {
  mirrorAlertObservationWrite(input);
}
function mirrorAlertWriteDeferred(input: Alert) {
  mirrorAlertWrite(input);
}
function mirrorAlertDeliveryWriteDeferred(input: AlertDelivery) {
  mirrorAlertDeliveryWrite(input);
}
function mirrorAlertUpdateDeferred(input: Alert) {
  mirrorAlertUpdate(input);
}
function mirrorAlertDeliveryUpdateDeferred(input: AlertDelivery) {
  mirrorAlertDeliveryUpdate(input);
}
function mirrorNotificationPreferencesWriteDeferred(input: NotificationPreferences) {
  mirrorNotificationPreferencesWrite(input);
}
function mirrorNotificationPreferencesDeleteDeferred(id: string) {
  mirrorNotificationPreferencesDelete(id);
}

async function persistTransactionRecord(record: TransactionRecord) {
  if (!getPostgresStorageAdapter().isConfigured()) return;
  try { await mirrorTransactionRecord(record); } catch { /* best-effort */ }
}

async function persistTransactionUpdate(hash: string, updates: Partial<TransactionRecord>) {
  if (!getPostgresStorageAdapter().isConfigured()) return;
  try {
    const existing = getTransactions().find((r) => r.hash.toLowerCase() === hash.toLowerCase());
    if (!existing) return;
    const merged: TransactionRecord = { ...existing, ...updates, hash: existing.hash, createdAt: existing.createdAt };
    await mirrorTransactionRecord(merged);
  } catch { /* best-effort */ }
}

async function persistTransactionEvent(event: TransactionLifecycleEvent) {
  if (!getPostgresStorageAdapter().isConfigured()) return;
  try { await mirrorTransactionLifecycleEvent(event); } catch { /* best-effort */ }
}

function getTransactionEvents() {
  memoryStore.__goldenRaccoonTransactionEvents ??= [];
  return memoryStore.__goldenRaccoonTransactionEvents;
}

function getTransactionObservations() {
  memoryStore.__goldenRaccoonTransactionObservations ??= [];
  return memoryStore.__goldenRaccoonTransactionObservations;
}

type CreateAgentRunInput = {
  walletAddress: string;
  mode?: AgentRunRecord["mode"];
  inputSnapshot?: Record<string, unknown>;
  targetToken?: AgentRunRecord["targetToken"];
  results: AgentResult[];
  userAction?: AgentRunRecord["userAction"];
};

export const storageSchemaContract = {
  tables: [
    "wallets",
    "agent_runs",
    "agent_results",
    "recommendations",
    "user_rules",
    "auto_mode_policies",
    "auto_mode_authorization_events",
    "approvals",
    "transactions",
    "transaction_lifecycle_events",
    "transaction_observations",
    "x402_payment_receipts",
    "x402_settlement_ledger",
    "token_identities",
    "source_snapshots",
    "alert_rules",
    "alert_observations",
    "alerts",
    "alert_deliveries",
    "watchlist_entries",
    "watchlist_scan_runs",
    "discovery_alerts",
    "authz_audit_entries",
  ],
  adapterApi: [
    "listAgentRunRecords",
    "getAgentRunRecord",
    "createAgentRunRecord",
    "listRecommendationRecords",
    "createRecommendationRecord",
    "listTransactionRecords",
    "getTransactionRecord",
    "getTransactionRecordByIdempotencyKey",
    "createTransactionRecord",
    "updateTransactionRecord",
    "listTransactionLifecycleEvents",
    "createTransactionLifecycleEvent",
    "listTransactionObservations",
    "createTransactionObservation",
    "listApprovalRecords",
    "createApprovalRecord",
    "listX402PaymentReceipts",
    "getX402PaymentReceiptByHeaderHash",
    "createX402PaymentReceipt",
    "getUserRuleRecord",
    "upsertUserRuleRecord",
    "getAutoModeSnapshot",
    "saveAutoModePolicy",
    "authorizeAutoMode",
    "closeAutoModeAuthorization",
    "listAlertRules",
    "getAlertRule",
    "upsertAlertRule",
    "deleteAlertRule",
    "listAlertObservations",
    "createAlertObservation",
    "listAlerts",
    "getAlert",
    "createAlert",
    "updateAlert",
    "listAlertDeliveries",
    "createAlertDelivery",
    "updateAlertDelivery",
    "ensureAlertRulesForWallet",
    "listWatchlistEntries",
    "getWatchlistEntry",
    "addWatchlistEntry",
    "removeWatchlistEntry",
    "listWatchlistScanRuns",
    "addWatchlistScanRun",
    "listDiscoveryAlerts",
    "acknowledgeDiscoveryAlert",
    "createDiscoveryAlert",
    "updateWatchlistEntryLatestScan",
    "exportWalletData",
    "deleteWalletData",
  ],
  migration: "db/migrations",
};

function getAgentRuns() {
  memoryStore.__goldenRaccoonAgentRuns ??= [];

  return memoryStore.__goldenRaccoonAgentRuns;
}

function getRecommendations() {
  memoryStore.__goldenRaccoonRecommendations ??= [];

  return memoryStore.__goldenRaccoonRecommendations;
}

function getTransactions() {
  memoryStore.__goldenRaccoonTransactions ??= [];

  return memoryStore.__goldenRaccoonTransactions;
}

function getApprovals() {
  memoryStore.__goldenRaccoonApprovals ??= [];

  return memoryStore.__goldenRaccoonApprovals;
}

function getUserRules() {
  memoryStore.__goldenRaccoonUserRules ??= [];

  return memoryStore.__goldenRaccoonUserRules;
}

function getX402PaymentReceipts() {
  memoryStore.__goldenRaccoonX402PaymentReceipts ??= [];

  return memoryStore.__goldenRaccoonX402PaymentReceipts;
}

function getAlertRulesStore() {
  memoryStore.__goldenRaccoonAlertRules ??= [];

  return memoryStore.__goldenRaccoonAlertRules;
}

function getAlertObservationsStore() {
  memoryStore.__goldenRaccoonAlertObservations ??= [];

  return memoryStore.__goldenRaccoonAlertObservations;
}

function getAlertsStore() {
  memoryStore.__goldenRaccoonAlerts ??= [];

  return memoryStore.__goldenRaccoonAlerts;
}

function getAlertDeliveriesStore() {
  memoryStore.__goldenRaccoonAlertDeliveries ??= [];

  return memoryStore.__goldenRaccoonAlertDeliveries;
}

function getNotificationPreferencesStore() {
  memoryStore.__goldenRaccoonNotificationPreferences ??= [];

  return memoryStore.__goldenRaccoonNotificationPreferences;
}

function getWatchlistEntries() {
  memoryStore.__goldenRaccoonWatchlistEntries ??= [];

  return memoryStore.__goldenRaccoonWatchlistEntries;
}

function getWatchlistScanRuns() {
  memoryStore.__goldenRaccoonWatchlistScanRuns ??= [];

  return memoryStore.__goldenRaccoonWatchlistScanRuns;
}

function getDiscoveryAlerts() {
  memoryStore.__goldenRaccoonDiscoveryAlerts ??= [];

  return memoryStore.__goldenRaccoonDiscoveryAlerts;
}

function createId() {
  return `run_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function createRecordId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function createAlertId() {
  return `alert_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(",")}]`;
  }

  if (value && typeof value === "object") {
    return `{${Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => `${JSON.stringify(key)}:${stableStringify(item)}`)
      .join(",")}}`;
  }

  return JSON.stringify(value);
}

export function hashSourceSnapshot(value: unknown) {
  const serialized = stableStringify(value);
  let hash = 5381;

  for (let index = 0; index < serialized.length; index += 1) {
    hash = (hash * 33) ^ serialized.charCodeAt(index);
  }

  return `snap_${(hash >>> 0).toString(16)}`;
}

export function getStorageHealth(): StorageHealth {
  const adapter = getPostgresStorageAdapter();
  const snapshot = adapter.getHealthSnapshot();

  if (snapshot.connectionStringPresent) {
    const detail = snapshot.connected
      ? `Postgres adapter connected (since ${snapshot.connectedAt}). Reads and writes use the persistent store. ${snapshot.mirrorSuccessCount} writes succeeded, ${snapshot.mirrorFailureCount} failed.`
      : snapshot.pgInstalled
        ? `Postgres connection string present but adapter has not connected yet (${snapshot.lastError ?? "no attempt yet"}). Reads fail closed until the connection succeeds.`
        : `Postgres connection string is configured but the \`pg\` client is not installed in this deployment. Run \`npm install pg\` to enable durable persistence.`;

    return {
      provider: "supabase_postgres",
      persistent: snapshot.connected,
      detail,
      schema: storageSchemaContract,
    };
  }

  return {
    provider: "memory",
    persistent: false,
    detail: "Using in-memory MVP storage. Records reset when the server process restarts. Set SUPABASE_DB_URL/POSTGRES_URL/DATABASE_URL plus `pg` to make alert storage durable.",
    schema: storageSchemaContract,
  };
}

export async function getStorageCounts(): Promise<StorageCounts> {
  const memoryCounts: StorageCounts = {
    agentRuns: getAgentRuns().length,
    recommendations: getRecommendations().length,
    transactions: getTransactions().length,
    approvals: getApprovals().length,
    userRules: getUserRules().length,
    x402PaymentReceipts: getX402PaymentReceipts().length,
    alertRules: getAlertRulesStore().length,
    alertObservations: getAlertObservationsStore().length,
    alerts: getAlertsStore().length,
    alertDeliveries: getAlertDeliveriesStore().length,
    notificationPreferences: getNotificationPreferencesStore().length,
  };

  if (await persistentReadsEnabled()) {
    return persistentStore.getStorageCounts(memoryCounts);
  }

  return memoryCounts;
}

function normalizeWallet(walletAddress?: string | null): string | undefined {
  return walletAddress?.trim().toLowerCase() || undefined;
}

async function persistentReadsEnabled() {
  if (!isPersistentStorageConfigured()) return false;
  const ready = await ensurePersistentStorageReady();
  if (!ready.ok) {
    throw new Error(`Persistent storage is configured but unavailable: ${ready.detail}`);
  }
  return true;
}

async function afterPersistentWrite(walletAddress?: string) {
  await invalidateStorageRequestCache();
  if (walletAddress) invalidateWalletCache(walletAddress);
}

function withNormalizedWallet<T extends { walletAddress: string }>(walletAddress?: string) {
  const normalized = normalizeWallet(walletAddress);

  return (record: T) => !normalized || record.walletAddress === normalized;
}

// ---------------- Alert Engine Storage ----------------

export async function ensureAlertRulesForWallet(walletAddress?: string) {
  const normalized = normalizeWallet(walletAddress);

  if (!normalized) return [];

  return (await listAlertRules(normalized));
}

export async function listAlertRules(walletAddress?: string) {
  if (await persistentReadsEnabled()) {
    return readThroughRequestCache(`alertRules:${normalizeWallet(walletAddress) ?? "*"}`, () =>
      persistentStore.listAlertRules(walletAddress),
    );
  }

  return [...getAlertRulesStore()]
    .filter(withNormalizedWallet(walletAddress))
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime());
}

export async function getAlertRule(id: string) {
  if (await persistentReadsEnabled()) {
    return readThroughRequestCache(`alertRule:${id}`, () => persistentStore.getAlertRule(id));
  }

  return getAlertRulesStore().find((rule) => rule.id === id);
}

export async function upsertAlertRule(input: AlertRule) {
  const now = new Date().toISOString();
  const normalized: AlertRule = {
    ...input,
    observationKey: input.observationKey?.trim() || undefined,
    hysteresis: Number.isFinite(input.hysteresis) ? Math.max(0, input.hysteresis) : 0,
    cooldownMinutes: Number.isFinite(input.cooldownMinutes) ? Math.max(0, Math.round(input.cooldownMinutes)) : 60,
    updatedAt: now,
    createdAt: input.createdAt ?? now,
    walletAddress: input.walletAddress.trim().toLowerCase(),
  };

  if (await persistentReadsEnabled()) {
    await persistentStore.upsertAlertRule(normalized);
    await afterPersistentWrite(normalized.walletAddress);
  }

  const existingIndex = getAlertRulesStore().findIndex((rule) => rule.id === normalized.id && rule.walletAddress === normalized.walletAddress);

  if (existingIndex >= 0) {
    getAlertRulesStore()[existingIndex] = normalized;
  } else {
    getAlertRulesStore().unshift(normalized);
  }

  if (!(await persistentReadsEnabled())) {
    mirrorAlertRuleWriteDeferred(normalized);
  }

  return normalized;
}

export async function deleteAlertRule(id: string, walletAddress?: string) {
  if (await persistentReadsEnabled()) {
    const deleted = await persistentStore.deleteAlertRule(id, walletAddress);
    if (deleted) await afterPersistentWrite(walletAddress);
    const store = getAlertRulesStore();
    const normalized = normalizeWallet(walletAddress);
    const targetIndex = store.findIndex((rule) => rule.id === id && (!normalized || rule.walletAddress === normalized));
    if (targetIndex >= 0) store.splice(targetIndex, 1);
    return deleted;
  }

  const store = getAlertRulesStore();
  const normalized = normalizeWallet(walletAddress);
  const targetIndex = store.findIndex((rule) => rule.id === id && (!normalized || rule.walletAddress === normalized));

  if (targetIndex < 0) return false;

  store.splice(targetIndex, 1);

  return true;
}

export async function listAlertObservations(walletAddress?: string, limit = 200) {
  if (await persistentReadsEnabled()) {
    return readThroughRequestCache(`alertObservations:${normalizeWallet(walletAddress) ?? "*"}:${limit}`, () =>
      persistentStore.listAlertObservations(walletAddress, limit),
    );
  }

  return [...getAlertObservationsStore()]
    .filter(withNormalizedWallet(walletAddress))
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())
    .slice(0, limit);
}

export async function createAlertObservation(input: Omit<AlertObservation, "id" | "createdAt">) {
  const observation: AlertObservation = {
    id: createRecordId("obs"),
    createdAt: new Date().toISOString(),
    ...input,
    walletAddress: input.walletAddress.trim().toLowerCase(),
  };

  if (await persistentReadsEnabled()) {
    await persistentStore.createAlertObservation(observation);
    await afterPersistentWrite(observation.walletAddress);
  } else {
    mirrorAlertObservationWriteDeferred(observation);
  }

  getAlertObservationsStore().unshift(observation);

  return observation;
}

export async function listAlerts(walletAddress?: string, status?: Alert["status"], limit = 200) {
  if (await persistentReadsEnabled()) {
    return readThroughRequestCache(
      `alerts:${normalizeWallet(walletAddress) ?? "*"}:${status ?? "*"}:${limit}`,
      () => persistentStore.listAlerts(walletAddress, status, limit),
    );
  }

  const normalizedWallet = normalizeWallet(walletAddress);

  return [...getAlertsStore()]
    .filter((alert) => !normalizedWallet || alert.walletAddress === normalizedWallet)
    .filter((alert) => !status || alert.status === status)
    .sort((left, right) => new Date(right.triggeredAt).getTime() - new Date(left.triggeredAt).getTime())
    .slice(0, limit);
}

export async function getAlert(id: string, walletAddress?: string) {
  if (await persistentReadsEnabled()) {
    return readThroughRequestCache(`alert:${id}:${normalizeWallet(walletAddress) ?? "*"}`, () =>
      persistentStore.getAlert(id, walletAddress),
    );
  }

  const alert = getAlertsStore().find((record) => record.id === id);

  if (!alert) return undefined;
  if (walletAddress && alert.walletAddress !== normalizeWallet(walletAddress)) return undefined;

  return alert;
}

export async function createAlert(input: Omit<Alert, "id" | "triggeredAt">) {
  const alert: Alert = {
    id: createAlertId(),
    triggeredAt: new Date().toISOString(),
    ...input,
    walletAddress: input.walletAddress.trim().toLowerCase(),
  };

  if (await persistentReadsEnabled()) {
    await persistentStore.createAlert(alert);
    await afterPersistentWrite(alert.walletAddress);
  } else {
    mirrorAlertWriteDeferred(alert);
  }

  getAlertsStore().unshift(alert);

  return alert;
}

export async function updateAlert(id: string, walletAddress: string, patch: Partial<Alert>) {
  if (await persistentReadsEnabled()) {
    const existing = await persistentStore.getAlert(id, walletAddress);
    if (!existing) return undefined;
    const updated = { ...existing, ...patch };
    await persistentStore.createAlert(updated);
    await afterPersistentWrite(walletAddress);
    const store = getAlertsStore();
    const index = store.findIndex((record) => record.id === id);
    if (index >= 0) store[index] = updated;
    else store.unshift(updated);
    return updated;
  }

  const store = getAlertsStore();
  const normalized = normalizeWallet(walletAddress);
  const index = store.findIndex((record) => record.id === id && record.walletAddress === normalized);

  if (index < 0) return undefined;

  store[index] = { ...store[index], ...patch };
  mirrorAlertUpdateDeferred(store[index]);

  return store[index];
}

export async function listAlertDeliveries(alertId?: string, walletAddress?: string) {
  if (await persistentReadsEnabled()) {
    return readThroughRequestCache(
      `alertDeliveries:${alertId ?? "*"}:${normalizeWallet(walletAddress) ?? "*"}`,
      () => persistentStore.listAlertDeliveries(alertId, walletAddress),
    );
  }

  return [...getAlertDeliveriesStore()]
    .filter((delivery) => !alertId || delivery.alertId === alertId)
    .filter(withNormalizedWallet(walletAddress))
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime());
}

export async function createAlertDelivery(input: Omit<AlertDelivery, "id" | "createdAt">) {
  const delivery: AlertDelivery = {
    id: createRecordId("delivery"),
    createdAt: new Date().toISOString(),
    ...input,
    walletAddress: input.walletAddress.trim().toLowerCase(),
  };

  if (await persistentReadsEnabled()) {
    await persistentStore.createAlertDelivery(delivery);
    await afterPersistentWrite(delivery.walletAddress);
  } else {
    mirrorAlertDeliveryWriteDeferred(delivery);
  }

  getAlertDeliveriesStore().unshift(delivery);

  return delivery;
}

export async function updateAlertDelivery(id: string, walletAddress: string, patch: Partial<AlertDelivery>) {
  if (await persistentReadsEnabled()) {
    const deliveries = await persistentStore.listAlertDeliveries(undefined, walletAddress);
    const existing = deliveries.find((record) => record.id === id);
    if (!existing) return undefined;
    const updated = { ...existing, ...patch };
    await persistentStore.createAlertDelivery(updated);
    await afterPersistentWrite(walletAddress);
    const store = getAlertDeliveriesStore();
    const index = store.findIndex((record) => record.id === id);
    if (index >= 0) store[index] = updated;
    else store.unshift(updated);
    return updated;
  }

  const store = getAlertDeliveriesStore();
  const index = store.findIndex((record) => record.id === id && record.walletAddress === walletAddress.toLowerCase());

  if (index < 0) return undefined;

  store[index] = { ...store[index], ...patch };
  mirrorAlertDeliveryUpdateDeferred(store[index]);

  return store[index];
}

// ------------- Notification preferences & routing (issue #152) -------------

export type NotificationPreferenceScope = {
  walletAddress: string;
  chainFamily: "evm" | "stellar";
  network: string;
};

/**
 * Returns the stored preferences for a (wallet, chainFamily, network) scope,
 * or `undefined` when none have been persisted yet.
 */
export async function getNotificationPreferences(scope: NotificationPreferenceScope) {
  const wallet = normalizeWallet(scope.walletAddress)!;
  const network = scope.network ?? "legacy-evm";

  if (await persistentReadsEnabled()) {
    return readThroughRequestCache(
      `notificationPreferences:${wallet}:${scope.chainFamily}:${network}`,
      () => persistentStore.getNotificationPreferences({ ...scope, walletAddress: wallet, network }),
    );
  }

  return getNotificationPreferencesStore().find(
    (pref) =>
      pref.walletAddress === wallet &&
      pref.chainFamily === scope.chainFamily &&
      pref.network === network,
  );
}

export async function listNotificationPreferences(walletAddress?: string) {
  if (await persistentReadsEnabled()) {
    return readThroughRequestCache(`notificationPreferencesList:${normalizeWallet(walletAddress) ?? "*"}`, () =>
      persistentStore.listNotificationPreferences(walletAddress),
    );
  }

  return [...getNotificationPreferencesStore()]
    .filter(withNormalizedWallet(walletAddress))
    .sort((left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime());
}

/**
 * Upserts a wallet's notification preferences for a chain scope. Creates a
 * stable id on first insert and reflects the write to Postgres.
 */
export async function upsertNotificationPreferences(input: NotificationPreferences) {
  const now = new Date().toISOString();
  const wallet = input.walletAddress.trim().toLowerCase();
  const network = input.network || "legacy-evm";
  const existing = (await persistentReadsEnabled())
    ? await persistentStore.getNotificationPreferences({
        walletAddress: wallet,
        chainFamily: input.chainFamily,
        network,
      })
    : getNotificationPreferencesStore().find(
        (pref) =>
          pref.walletAddress === wallet &&
          pref.chainFamily === input.chainFamily &&
          pref.network === network,
      );
  const existingIndex = getNotificationPreferencesStore().findIndex(
    (pref) =>
      pref.walletAddress === wallet &&
      pref.chainFamily === input.chainFamily &&
      pref.network === network,
  );

  const record: NotificationPreferences = {
    ...input,
    id: existing?.id ?? (existingIndex >= 0 ? getNotificationPreferencesStore()[existingIndex].id : `nfpref_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`),
    walletAddress: wallet,
    network,
    updatedAt: now,
  };

  if (await persistentReadsEnabled()) {
    await persistentStore.upsertNotificationPreferences(record);
    await afterPersistentWrite(wallet);
  } else {
    mirrorNotificationPreferencesWriteDeferred(record);
  }

  if (existingIndex >= 0) {
    getNotificationPreferencesStore()[existingIndex] = record;
  } else {
    getNotificationPreferencesStore().unshift(record);
  }

  return record;
}

export async function deleteNotificationPreferences(id: string) {
  if (await persistentReadsEnabled()) {
    const deleted = await persistentStore.deleteNotificationPreferences(id);
    if (deleted) await afterPersistentWrite();
    const store = getNotificationPreferencesStore();
    const index = store.findIndex((pref) => pref.id === id);
    if (index >= 0) store.splice(index, 1);
    return deleted;
  }

  const store = getNotificationPreferencesStore();
  const index = store.findIndex((pref) => pref.id === id);

  if (index < 0) return false;

  store.splice(index, 1);
  mirrorNotificationPreferencesDeleteDeferred(id);

  return true;
}

export function summarizeDeliveries(deliveries: AlertDelivery[]) {
  const deliverableByChannel: Record<AlertDeliveryChannel, string> = {
    in_app: "delivered",
    email: "no_env",
    telegram: "no_env",
    discord: "no_env",
  };

  return {
    delivered: deliveries.filter((delivery) => delivery.status === "delivered").map((delivery) => delivery.channel),
    failed: deliveries
      .filter((delivery) => delivery.status === "failed")
      .map((delivery) => ({ channel: delivery.channel, error: delivery.errorDetail ?? "delivery failed" })),
    skipped: [
      ...deliveries
        .filter((delivery) => delivery.status === "skipped")
        .map((delivery) => ({ channel: delivery.channel, reason: delivery.errorDetail ?? "skipped" })),
      ...(["in_app", "email", "telegram", "discord"] as AlertDeliveryChannel[])
        .filter((channel) => !deliveries.some((delivery) => delivery.channel === channel))
        .map((channel) => ({ channel, reason: deliverableByChannel[channel] === "delivered" ? "in-app inbox is always available" : "delivery channel is not configured" })),
    ],
  };
}

export async function listAgentRunRecords(walletAddress?: string) {
  if (await persistentReadsEnabled()) {
    return readThroughRequestCache(`agentRuns:${walletAddress?.toLowerCase() ?? "*"}`, () =>
      persistentStore.listAgentRunRecords(walletAddress),
    );
  }

  const normalizedWallet = walletAddress?.toLowerCase();

  return getAgentRuns()
    .filter((record) => !normalizedWallet || record.walletAddress.toLowerCase() === normalizedWallet)
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime());
}

export async function getAgentRunRecord(id: string) {
  if (await persistentReadsEnabled()) {
    return readThroughRequestCache(`agentRun:${id}`, () => persistentStore.getAgentRunRecord(id));
  }

  return getAgentRuns().find((record) => record.id === id);
}

export async function createAgentRunRecord(input: CreateAgentRunInput): Promise<AgentRunRecord> {
  for (const result of input.results) {
    const parsed = validateAgentResult(result);

    if (!parsed.success) {
      throw new Error(`Invalid AgentResult cannot be stored for ${result.agent}: ${parsed.error.message}`);
    }
  }

  const decision = [...input.results].reverse().find((result) => result.agent === "decision");
  const failed = input.results.some((result) => result.status === "error" || result.status === "unavailable");
  const completed = input.results.some((result) => result.agent === "decision");
  const sourceStatuses = input.results.map((result) => ({
    agent: result.agent,
    connected: result.sources.filter((source) => source.status === "connected").length,
    unavailable: result.sources.filter((source) => source.status === "unavailable").length,
    mock: result.sources.filter((source) => source.status === "mock").length,
  }));
  const resultSnapshots = input.results.map((result) => ({
    agent: result.agent,
    rawSignals: result.rawSignals ?? {},
    sources: result.sources,
    sourceSnapshotHash: hashSourceSnapshot({
      agent: result.agent,
      sources: result.sources,
      rawSignals: result.rawSignals ?? {},
    }),
    immutable: true,
    decisionExplanation: result.agent === "decision" ? result.rawSignals?.explanation : undefined,
  }));
  const record: AgentRunRecord = {
    id: createId(),
    walletAddress: input.walletAddress,
    mode: input.mode,
    targetToken: input.targetToken,
    status: completed ? (failed ? "partial" : "completed") : "failed",
    recommendation: decision?.recommendedAction ?? "manual_review",
    decisionScore: decision?.score ?? Math.max(...input.results.map((result) => result.score), 50),
    confidence: decision?.confidence ?? 0.28,
    summary: decision?.summary ?? "Agent run ended before a final decision was produced.",
    results: input.results,
    sourceStatuses,
    inputSnapshot: {
      ...(input.inputSnapshot ?? {}),
      resultSnapshots,
    },
    userAction: input.userAction ?? "pending",
    createdAt: new Date().toISOString(),
  };

  if (await persistentReadsEnabled()) {
    await persistentStore.createAgentRunRecord(record);
    await afterPersistentWrite(record.walletAddress);
  }

  getAgentRuns().unshift(record);
  await createRecommendationRecord({
    runId: record.id,
    walletAddress: record.walletAddress,
    action: record.recommendation,
    decisionScore: record.decisionScore,
    confidence: record.confidence,
    summary: record.summary,
  });

  return record;
}

export async function listRecommendationRecords(walletAddress?: string) {
  if (await persistentReadsEnabled()) {
    return readThroughRequestCache(`recommendations:${walletAddress ?? "*"}`, () =>
      persistentStore.listRecommendationRecords(walletAddress),
    );
  }

  return getRecommendations()
    .filter((record) => !walletAddress || walletsMatch(record.walletAddress, walletAddress))
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime());
}

export async function createRecommendationRecord(input: Omit<RecommendationRecord, "id" | "createdAt">) {
  const record: RecommendationRecord = {
    id: createRecordId("rec"),
    createdAt: new Date().toISOString(),
    ...input,
    walletAddress: canonicalWalletAddress(input.walletAddress),
  };

  if (await persistentReadsEnabled()) {
    await persistentStore.createRecommendationRecord(record);
    await afterPersistentWrite(record.walletAddress);
  }

  getRecommendations().unshift(record);
  mirrorRecommendationWrite(record);

  return record;
}

export async function listTransactionRecords(walletAddress?: string) {
  if (await persistentReadsEnabled()) {
    return readThroughRequestCache(`transactions:${walletAddress?.toLowerCase() ?? "*"}`, () =>
      persistentStore.listTransactionRecords(walletAddress),
    );
  }

  const normalizedWallet = walletAddress?.toLowerCase();

  return getTransactions()
    .filter((record) => !normalizedWallet || record.walletAddress?.toLowerCase() === normalizedWallet)
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime());
}

export async function listTransactionRecordsPaginated(
  walletAddress?: string,
  options: { cursor?: string; limit?: number } = {},
) {
  const all = await listTransactionRecords(walletAddress);
  const limit = Math.min(200, Math.max(1, options.limit ?? 50));
  const offset = options.cursor ? Math.max(0, all.findIndex((record) => record.hash === options.cursor) + 1) : 0;
  const items = all.slice(offset, offset + limit);
  return {
    items,
    total: all.length,
    nextCursor: offset + limit < all.length ? items.at(-1)?.hash : undefined,
  };
}

export async function getTransactionRecord(hash: string) {
  const family: ChainFamily = isTransactionHashForChain(hash, "evm")
    ? "evm"
    : isTransactionHashForChain(hash, "stellar")
      ? "stellar"
      : "evm";
  return getTransactionRecordForFamily(hash, family);
}

export async function getTransactionRecordForFamily(hash: string, family: ChainFamily) {
  if (await persistentReadsEnabled()) {
    return readThroughRequestCache(`transaction:${family}:${hash}`, () =>
      persistentStore.getTransactionRecordForFamily(hash, family),
    );
  }

  const normalized = canonicalizeTransactionHash(hash, family);
  return getTransactions().find((record) => canonicalizeTransactionHash(record.hash, record.chainFamily) === normalized);
}

export async function getTransactionRecordByIdempotencyKey(walletAddress: string, idempotencyKey: string) {
  if (!idempotencyKey) return undefined;
  if (await persistentReadsEnabled()) {
    return readThroughRequestCache(`transactionIdem:${walletAddress}:${idempotencyKey}`, () =>
      persistentStore.getTransactionRecordByIdempotencyKey(walletAddress, idempotencyKey),
    );
  }

  const normalizedWallet = walletAddress.trim().toLowerCase();
  return getTransactions().find((record) =>
    record.idempotencyKey === idempotencyKey && (record.walletAddress ?? "").trim().toLowerCase() === normalizedWallet,
  );
}

export async function createTransactionRecord(input: Omit<TransactionRecord, "createdAt" | "lifecycleStatus"> & { createdAt?: string; lifecycleStatus?: TransactionLifecycleStatus }) {
  const existing = await getTransactionRecord(input.hash);

  if (existing) {
    return existing;
  }

  const lifecycleStatus: TransactionLifecycleStatus = input.lifecycleStatus ?? input.status ?? "prepared";
  const record: TransactionRecord = {
    ...input,
    lifecycleStatus,
    status: lifecycleStatus,
    createdAt: input.createdAt ?? new Date().toISOString(),
  };

  if (await persistentReadsEnabled()) {
    await persistentStore.createTransactionRecord(record);
    await afterPersistentWrite(record.walletAddress);
  } else {
    persistTransactionRecord(record);
  }

  getTransactions().unshift(record);
  if (record.walletAddress) invalidatePortfolioForWallet(record.walletAddress);

  return record;
}

export async function updateTransactionRecord(hash: string, updates: Partial<Omit<TransactionRecord, "hash" | "createdAt">> & { status?: TransactionLifecycleStatus }) {
  if (await persistentReadsEnabled()) {
    const previous = await getTransactionRecord(hash);
    if (!previous) return undefined;
    const nextStatus: TransactionLifecycleStatus = updates.status ?? updates.lifecycleStatus ?? previous.lifecycleStatus;
    const merged: TransactionRecord = {
      ...previous,
      ...updates,
      hash: previous.hash,
      createdAt: previous.createdAt,
      lifecycleStatus: nextStatus,
      status: nextStatus,
    };
    await persistentStore.createTransactionRecord(merged);
    await afterPersistentWrite(merged.walletAddress);
    const list = getTransactions();
    const existingIndex = list.findIndex((record) => record.hash.toLowerCase() === hash.toLowerCase());
    if (existingIndex >= 0) list[existingIndex] = merged;
    else list.unshift(merged);
    if (merged.walletAddress) invalidatePortfolioForWallet(merged.walletAddress);
    return merged;
  }

  const list = getTransactions();
  const existingIndex = list.findIndex((record) => record.hash.toLowerCase() === hash.toLowerCase());

  if (existingIndex < 0) {
    return undefined;
  }

  const previous = list[existingIndex];
  const nextStatus: TransactionLifecycleStatus = updates.status ?? updates.lifecycleStatus ?? previous.lifecycleStatus;
  const merged: TransactionRecord = {
    ...previous,
    ...updates,
    hash: previous.hash,
    createdAt: previous.createdAt,
    lifecycleStatus: nextStatus,
    status: nextStatus,
  };

  list[existingIndex] = merged;
  persistTransactionUpdate(hash, updates);
  if (merged.walletAddress) invalidatePortfolioForWallet(merged.walletAddress);

  return merged;
}

export async function listTransactionLifecycleEvents(hash: string) {
  if (await persistentReadsEnabled()) {
    return readThroughRequestCache(`txEvents:${hash.trim().toLowerCase()}`, () =>
      persistentStore.listTransactionLifecycleEvents(hash),
    );
  }

  const normalized = hash.trim().toLowerCase();
  return getTransactionEvents()
    .filter((event) => event.hash.toLowerCase() === normalized)
    .sort((left, right) => new Date(right.occurredAt).getTime() - new Date(left.occurredAt).getTime());
}

export async function listTransactionObservations(hash: string) {
  if (await persistentReadsEnabled()) {
    return readThroughRequestCache(`txObservations:${hash.trim().toLowerCase()}`, () =>
      persistentStore.listTransactionObservations(hash),
    );
  }

  const normalized = hash.trim().toLowerCase();
  return getTransactionObservations()
    .filter((observation) => observation.hash.toLowerCase() === normalized)
    .sort((left, right) => new Date(right.observedAt).getTime() - new Date(left.observedAt).getTime());
}

export async function createTransactionObservation(
  input: Omit<TransactionObservation, "id" | "observedAt"> & { observedAt?: string },
) {
  const existingList = await listTransactionObservations(input.hash);
  const existing = existingList.find(
    (observation) => observation.hash.toLowerCase() === input.hash.toLowerCase() && observation.evidenceKey === input.evidenceKey,
  );
  if (existing) return { observation: existing, created: false };
  const observation: TransactionObservation = {
    ...input,
    id: createRecordId("tx_observation"),
    observedAt: input.observedAt ?? new Date().toISOString(),
  };

  if (await persistentReadsEnabled()) {
    await persistentStore.createTransactionObservation(observation);
    await afterPersistentWrite();
  }

  getTransactionObservations().unshift(observation);
  return { observation, created: true };
}

export async function createTransactionLifecycleEvent(input: Omit<TransactionLifecycleEvent, "id" | "occurredAt"> & { occurredAt?: string }) {
  const event: TransactionLifecycleEvent = {
    id: createRecordId("tx_event"),
    occurredAt: input.occurredAt ?? new Date().toISOString(),
    ...input,
  };

  if (await persistentReadsEnabled()) {
    await persistentStore.createTransactionLifecycleEvent(event);
    await afterPersistentWrite();
  } else {
    persistTransactionEvent(event);
  }

  getTransactionEvents().unshift(event);

  return event;
}

export function canonicalizeTransactionHash(hash: string, family: ChainFamily = "evm") {
  const trimmed = hash.trim();
  return family === "stellar" ? trimmed.toUpperCase() : trimmed.toLowerCase();
}

export async function appendLifecycleEventByName(hash: string, event: TransactionLifecycleEventName, detail?: Record<string, unknown>, provider?: { label: string; url?: string }) {
  return createTransactionLifecycleEvent({
    hash,
    event,
    detail,
    provider: provider?.label,
    providerUrl: provider?.url,
  });
}

export function isImmutableTerminal(status: TransactionLifecycleStatus) {
  return status === "confirmed" || status === "failed" || status === "replaced" || status === "dropped" || status === "expired" || status === "user_rejected";
}

export function listApprovalRecords(walletAddress?: string) {
  return getApprovals()
    .filter((record) => !walletAddress || walletsMatch(record.walletAddress, walletAddress))
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime());
}

export function createApprovalRecord(
  input: Omit<UserApprovalRecord, "id" | "createdAt" | "status" | "autoExecuted"> & {
    status?: UserApprovalRecord["status"];
  },
) {
  const record: UserApprovalRecord = {
    id: createRecordId("approval"),
    ...input,
    walletAddress: canonicalWalletAddress(input.walletAddress),
    status: input.status ?? "confirmed",
    autoExecuted: false,
    createdAt: new Date().toISOString(),
  };

  getApprovals().unshift(record);
  mirrorApprovalWrite(record);

  return record;
}

/**
 * Fetch the wallet-scoped source records for an audit bundle export. Returns
 * decisions, approvals, and transactions for a single wallet — the raw inputs
 * the privacy bundle redacts and hashes. Never returns another wallet's data.
 */
export async function getAuditSourceRecords(walletAddress: string): Promise<{
  decisions: RecommendationRecord[];
  approvals: UserApprovalRecord[];
  transactions: TransactionRecord[];
}> {
  return {
    decisions: await listRecommendationRecords(walletAddress),
    approvals: listApprovalRecords(walletAddress),
    transactions: await listTransactionRecords(walletAddress),
  };
}

export function getUserRuleRecord(
  walletAddress = "0xDemoWallet",
  _scope?: { chainFamily?: string; network?: string },
) {
  const existing = getUserRules().find((rule) => walletsMatch(rule.walletAddress, walletAddress));

  return {
    ...getDefaultRules(walletAddress),
    ...existing,
    autoExecute: false,
  };
}

export function upsertUserRuleRecord(input: UserRule) {
  const walletAddress = canonicalWalletAddress(input.walletAddress);
  const createdAt = input.createdAt ?? new Date().toISOString();
  const defaults = getDefaultRules(walletAddress);
  const existingIndex = getUserRules().findIndex((rule) => walletsMatch(rule.walletAddress, walletAddress));
  // Always auto-increment version on every upsert so decision/execution
  // see a monotonically-increasing versioned snapshot. Client-supplied
  // version is ignored — trusted storage owns the version counter.
  const currentVersion = existingIndex >= 0 ? (getUserRules()[existingIndex].version ?? 0) : 0;
  const record: UserRule = {
    ...defaults,
    ...input,
    walletAddress,
    autoExecute: false,
    version: currentVersion + 1,
    createdAt,
  };

  if (existingIndex >= 0) {
    getUserRules()[existingIndex] = record;
  } else {
    getUserRules().unshift(record);
  }

  mirrorUserRuleWrite(record);

  return record;
}

export function resetMemoryStorageForTests() {
  memoryStore.__goldenRaccoonAlertRules = [];
  memoryStore.__goldenRaccoonAlertObservations = [];
  memoryStore.__goldenRaccoonAlerts = [];
  memoryStore.__goldenRaccoonAlertDeliveries = [];
  memoryStore.__goldenRaccoonNotificationPreferences = [];
  memoryStore.__goldenRaccoonAgentRuns = [];
  memoryStore.__goldenRaccoonRecommendations = [];
  memoryStore.__goldenRaccoonTransactions = [];
  memoryStore.__goldenRaccoonTransactionEvents = [];
  memoryStore.__goldenRaccoonTransactionObservations = [];
  memoryStore.__goldenRaccoonApprovals = [];
  memoryStore.__goldenRaccoonUserRules = [];
  memoryStore.__goldenRaccoonX402PaymentReceipts = [];
  memoryStore.__goldenRaccoonWatchlistEntries = [];
  memoryStore.__goldenRaccoonWatchlistScanRuns = [];
  memoryStore.__goldenRaccoonDiscoveryAlerts = [];
  memoryStore.__goldenRaccoonHydrationPromise = undefined;
  memoryStore.__goldenRaccoonHydrationStarted = false;
  memoryStore.__goldenRaccoonLastHydration = undefined;
}

export function listX402PaymentReceipts() {
  return getX402PaymentReceipts().sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime());
}

export function getX402PaymentReceiptByHeaderHash(paymentHeaderHash: string) {
  return getX402PaymentReceipts().find((record) => record.paymentHeaderHash === paymentHeaderHash);
}

export function createX402PaymentReceipt(input: Omit<X402PaymentReceipt, "id" | "createdAt" | "updatedAt"> & { createdAt?: string; updatedAt?: string }) {
  const existing =  getX402PaymentReceiptByHeaderHash(input.paymentHeaderHash);

  if (existing) {
    return {
      ...existing,
      verificationStatus: "duplicate" as const,
      updatedAt: new Date().toISOString(),
    };
  }

  const createdAt = input.createdAt ?? new Date().toISOString();
  const chainFamily = input.chainFamily ?? "evm";
  const record: X402PaymentReceipt = {
    id: createRecordId("x402"),
    ...input,
    chainFamily,
    payerIdentity: input.payer || input.transactionHash
      ? { chainFamily, payer: input.payer, transactionHash: input.transactionHash }
      : undefined,
    createdAt,
    updatedAt: input.updatedAt ?? createdAt,
  };

  getX402PaymentReceipts().unshift(record);

  return record;
}
type CreateWatchlistInput = WatchlistEntryInput & {
  identityKey: string;
};

export async function listWatchlistEntries(walletAddress?: string) {
  if (await persistentReadsEnabled()) {
    return readThroughRequestCache(`watchlist:${walletAddress?.toLowerCase() ?? "*"}`, () =>
      persistentStore.listWatchlistEntries(walletAddress),
    );
  }

  const normalizedWallet = walletAddress?.toLowerCase();

  return getWatchlistEntries()
    .filter((entry) => !normalizedWallet || entry.walletAddress.toLowerCase() === normalizedWallet)
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime());
}

export async function getWatchlistEntry(id: string) {
  if (await persistentReadsEnabled()) {
    return readThroughRequestCache(`watchlistEntry:${id}`, () => persistentStore.getWatchlistEntry(id));
  }

  return getWatchlistEntries().find((entry) => entry.id === id);
}

export type AddWatchlistEntryResult = {
  entry: WatchlistEntry;
  alreadyExisted: boolean;
};

export async function addWatchlistEntry(input: CreateWatchlistInput): Promise<AddWatchlistEntryResult> {
  const normalizedWallet = input.walletAddress.trim();
  const existing = (await listWatchlistEntries(normalizedWallet)).find(
    (entry) =>
      entry.walletAddress.toLowerCase() === normalizedWallet.toLowerCase() &&
      entry.identityKey === input.identityKey,
  );

  if (existing) {
    return { entry: existing, alreadyExisted: true };
  }

  const entry: WatchlistEntry = {
    id: createRecordId("watch"),
    walletAddress: normalizedWallet,
    identityKey: input.identityKey,
    chain: input.chain,
    network: input.network,
    contractAddress: input.contractAddress,
    pairAddress: input.pairAddress,
    symbol: input.symbol,
    tokenName: input.tokenName,
    assetKey: input.assetKey,
    issuer: input.issuer,
    assetType: input.assetType,
    source: input.source,
    note: input.note,
    createdAt: new Date().toISOString(),
  };

  if (await persistentReadsEnabled()) {
    await persistentStore.addWatchlistEntry(entry);
    await afterPersistentWrite(entry.walletAddress);
  } else {
    mirrorWatchlistEntryWrite(entry);
  }

  getWatchlistEntries().unshift(entry);
  invalidateWalletCache(entry.walletAddress);

  return { entry, alreadyExisted: false };
}

export async function removeWatchlistEntry(id: string) {
  if (await persistentReadsEnabled()) {
    const existing = await persistentStore.getWatchlistEntry(id);
    const removed = await persistentStore.removeWatchlistEntry(id);
    if (removed) await afterPersistentWrite(existing?.walletAddress);
    memoryStore.__goldenRaccoonWatchlistEntries = getWatchlistEntries().filter((entry) => entry.id !== id);
    memoryStore.__goldenRaccoonWatchlistScanRuns = getWatchlistScanRuns().filter((run) => run.entryId !== id);
    memoryStore.__goldenRaccoonDiscoveryAlerts = getDiscoveryAlerts().filter((alert) => alert.entryId !== id);
    return removed;
  }

  const store = getWatchlistEntries();
  const remaining = store.filter((entry) => entry.id !== id);
  const removed = store.length - remaining.length;

  memoryStore.__goldenRaccoonWatchlistEntries = remaining;

  const runs = getWatchlistScanRuns().filter((run) => run.entryId !== id);
  memoryStore.__goldenRaccoonWatchlistScanRuns = runs;

  const alerts = getDiscoveryAlerts().filter((alert) => alert.entryId !== id);
  memoryStore.__goldenRaccoonDiscoveryAlerts = alerts;

  if (removed > 0) {
    mirrorWatchlistEntryDeletion(id);
    const removedEntry = store.find((entry) => entry.id === id);
    if (removedEntry?.walletAddress) invalidateWalletCache(removedEntry.walletAddress);
  }

  return removed > 0;
}

type AddWatchlistScanRunInput = {
  entryId: string;
  walletAddress: string;
  identityKey: string;
  classification: DiscoveryClassification;
  classificationReasons: string[];
  confidence: number;
  score: number;
  sourceLineage: AgentSource[];
  missingData: AgentMissingData[];
  riskReport?: WatchlistScanRun["riskReport"];
  agentRunId?: string;
  status?: WatchlistScanRun["status"];
};

export async function addWatchlistScanRun(input: AddWatchlistScanRunInput): Promise<WatchlistScanRun> {
  const previous = (await listWatchlistScanRuns(input.entryId))[0];

  const run: WatchlistScanRun = {
    id: createRecordId("wscan"),
    entryId: input.entryId,
    walletAddress: input.walletAddress,
    identityKey: input.identityKey,
    agentRunId: input.agentRunId,
    classification: input.classification,
    classificationReasons: input.classificationReasons,
    confidence: input.confidence,
    score: input.score,
    sourceLineage: input.sourceLineage,
    missingData: input.missingData,
    riskReport: input.riskReport,
    status: input.status ?? "completed",
    previousRunId: previous?.id,
    scannedAt: new Date().toISOString(),
  };

  if (await persistentReadsEnabled()) {
    await persistentStore.addWatchlistScanRun(run);
    await afterPersistentWrite(run.walletAddress);
  } else {
    mirrorWatchlistScanRunWrite(run);
  }

  getWatchlistScanRuns().unshift(run);
  await updateWatchlistEntryLatestScan(input.entryId, {
    scanRunId: run.id,
    classification: run.classification,
    score: run.score,
    scannedAt: run.scannedAt,
    status: run.status,
  });

  return run;
}

export async function updateWatchlistEntryLatestScan(
  id: string,
  update: {
    scanRunId: string;
    classification: DiscoveryClassification;
    score: number;
    scannedAt: string;
    status: WatchlistScanRun["status"];
  },
) {
  const entry = (await persistentReadsEnabled())
    ? await persistentStore.getWatchlistEntry(id)
    : getWatchlistEntries().find((candidate) => candidate.id === id);

  if (!entry) {
    return undefined;
  }

  entry.lastScannedAt = update.scannedAt;
  entry.latestScanRunId = update.scanRunId;
  entry.latestStatus = update.status === "failed" ? "stale" : update.status;
  invalidateWalletCache(entry.walletAddress);

  if (update.status === "failed") {
    const hasPriorSuccess = entry.successfulScanRunIds && entry.successfulScanRunIds.length > 0;

    if (!hasPriorSuccess) {
      entry.latestStatus = "stale";
    }
  } else {
    entry.latestClassification = update.classification;
    entry.latestScore = update.score;
    entry.successfulScanRunIds = [update.scanRunId, ...(entry.successfulScanRunIds ?? [])].slice(0, 50);
  }

  // When the scan failed, preserve the prior visible classification/score and mark
  // status as "stale" instead of "failed" — the same semantics the in-memory store
  // enforces above. Without this guard the Postgres mirror would overwrite the last
  // successful scan's evidence with the failed run's placeholder values.
  const mirrorClassification = update.status === "failed" ? (entry.latestClassification ?? update.classification) : update.classification;
  const mirrorScore = update.status === "failed" ? (entry.latestScore ?? update.score) : update.score;
  const mirrorStatus = update.status === "failed" ? "stale" : update.status;

  if (await persistentReadsEnabled()) {
    await persistentStore.updateWatchlistEntryLatestScan(id, {
      classification: mirrorClassification,
      score: mirrorScore,
      scannedAt: update.scannedAt,
      status: mirrorStatus,
      scanRunId: update.scanRunId,
    });
    await afterPersistentWrite(entry.walletAddress);
    const memoryEntry = getWatchlistEntries().find((candidate) => candidate.id === id);
    if (memoryEntry) Object.assign(memoryEntry, entry);
  } else {
    mirrorWatchlistEntryLatestScanUpdate(id, {
      classification: mirrorClassification,
      score: mirrorScore,
      scannedAt: update.scannedAt,
      status: mirrorStatus,
      scanRunId: update.scanRunId,
    });
  }

  return entry;
}

export async function listWatchlistScanRuns(entryId?: string) {
  if (await persistentReadsEnabled()) {
    return readThroughRequestCache(`watchlistScanRuns:${entryId ?? "*"}`, () =>
      persistentStore.listWatchlistScanRuns(entryId),
    );
  }

  return getWatchlistScanRuns()
    .filter((run) => !entryId || run.entryId === entryId)
    .sort((left, right) => new Date(right.scannedAt).getTime() - new Date(left.scannedAt).getTime());
}

type CreateDiscoveryAlertInput = {
  walletAddress: string;
  entryId?: string;
  runId?: string;
  kind: DiscoveryAlert["kind"];
  title: string;
  detail: string;
  severity: RiskLevel;
  sourceLabel?: string;
};

export function createDiscoveryAlert(input: CreateDiscoveryAlertInput): DiscoveryAlert {
  const alert: DiscoveryAlert = {
    id: createRecordId("alert"),
    walletAddress: input.walletAddress,
    entryId: input.entryId,
    runId: input.runId,
    kind: input.kind,
    title: input.title,
    detail: input.detail,
    severity: input.severity,
    sourceLabel: input.sourceLabel,
    acknowledged: false,
    createdAt: new Date().toISOString(),
  };

  getDiscoveryAlerts().unshift(alert);

  return alert;
}

export function listDiscoveryAlerts(walletAddress?: string) {
  const normalizedWallet = walletAddress?.toLowerCase();

  return getDiscoveryAlerts()
    .filter((alert) => !normalizedWallet || alert.walletAddress.toLowerCase() === normalizedWallet)
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime());
}

export function acknowledgeDiscoveryAlert(id: string) {
  const alert = getDiscoveryAlerts().find((candidate) => candidate.id === id);

  if (!alert) {
    return undefined;
  }

  alert.acknowledged = true;

  return alert;
}

function matchesWalletAddress(
  fieldWallet: string | undefined | null,
  targetWallet: string,
  fieldNetwork?: string,
  targetNetwork?: string
): boolean {
  if (!fieldWallet) return false;
  const rawTarget = targetWallet.trim();
  const rawField = fieldWallet.trim();
  const walletMatches = rawTarget.startsWith("0x")
    ? rawField.toLowerCase() === rawTarget.toLowerCase()
    : rawField === rawTarget || rawField.toLowerCase() === rawTarget.toLowerCase();
  if (!walletMatches) return false;
  if (targetNetwork && fieldNetwork) {
    return fieldNetwork.trim().toLowerCase() === targetNetwork.trim().toLowerCase();
  }
  return true;
}

export async function exportWalletData(walletAddress: string, network?: string, chainFamily?: "evm" | "stellar") {
  const normalized = walletAddress.trim();
  const isEvm = normalized.startsWith("0x");
  const canonicalWallet = isEvm ? normalized.toLowerCase() : normalized;
  const targetNetwork = network?.trim();

  const memoryData = {
    agentRuns: (await listAgentRunRecords()).filter((r) => matchesWalletAddress(r.walletAddress, canonicalWallet)),
    recommendations: (await listRecommendationRecords()).filter((r) => matchesWalletAddress(r.walletAddress, canonicalWallet)),
    approvals: getApprovals().filter((r) => matchesWalletAddress(r.walletAddress, canonicalWallet, r.network, targetNetwork)),
    transactions: (await listTransactionRecords()).filter((r) => matchesWalletAddress(r.walletAddress, canonicalWallet, r.network, targetNetwork)),
    x402PaymentReceipts: getX402PaymentReceipts().filter((r) => matchesWalletAddress(r.walletAddress, canonicalWallet, r.network, targetNetwork)),
    userRules: getUserRules().filter((r) => matchesWalletAddress(r.walletAddress, canonicalWallet)),
    alertRules: (await listAlertRules()).filter((r) => matchesWalletAddress(r.walletAddress, canonicalWallet)),
    alertObservations: (await listAlertObservations()).filter((r) => matchesWalletAddress(r.walletAddress, canonicalWallet)),
    alerts: (await listAlerts()).filter((r) => matchesWalletAddress(r.walletAddress, canonicalWallet)),
    alertDeliveries: (await listAlertDeliveries()).filter((r) => matchesWalletAddress(r.walletAddress, canonicalWallet)),
    watchlistEntries: (await listWatchlistEntries()).filter((r) => matchesWalletAddress(r.walletAddress, canonicalWallet)),
    watchlistScanRuns: (await listWatchlistScanRuns()).filter((r) => matchesWalletAddress(r.walletAddress, canonicalWallet)),
    discoveryAlerts: getDiscoveryAlerts().filter((r) => matchesWalletAddress(r.walletAddress, canonicalWallet)),
  };

  let pgData: Record<string, unknown[]> = {};
  try {
    pgData = await exportWalletDataFromPg(canonicalWallet, network, chainFamily);
  } catch {
    // optional PG export
  }

  return {
    exportedAt: new Date().toISOString(),
    schemaVersion: "v1",
    walletAddress: canonicalWallet,
    network: targetNetwork ?? (isEvm ? "ethereum" : "soroban-testnet"),
    chainFamily: chainFamily ?? (isEvm ? ("evm" as const) : ("stellar" as const)),
    memoryData,
    pgData,
  };
}

export async function deleteWalletData(
  walletAddress: string,
  network?: string,
  chainFamily?: "evm" | "stellar"
): Promise<{
  ok: boolean;
  deletedAt: string;
  walletAddress: string;
  network?: string;
  chainFamily: "evm" | "stellar";
  memoryRecordsRemoved: number;
  memoryAuditRecordsUnlinked: number;
  portfolioCacheEvicted: number;
  pgResult: { deletedCount: number; unlinkedAuditCount: number };
}> {
  const normalized = walletAddress.trim();
  const isEvm = normalized.startsWith("0x");
  const canonicalWallet = isEvm ? normalized.toLowerCase() : normalized;
  const targetChainFamily = chainFamily ?? (isEvm ? "evm" : "stellar");
  const targetNetwork = network?.trim();

  const portfolioCacheEvicted = clearPortfolioCacheForWallet(canonicalWallet);

  let memoryRecordsRemoved = 0;
  let memoryAuditRecordsUnlinked = 0;

  if (memoryStore.__goldenRaccoonAgentRuns && !targetNetwork) {
    const before = memoryStore.__goldenRaccoonAgentRuns.length;
    memoryStore.__goldenRaccoonAgentRuns = memoryStore.__goldenRaccoonAgentRuns.filter(
      (r) => !matchesWalletAddress(r.walletAddress, canonicalWallet)
    );
    memoryRecordsRemoved += before - memoryStore.__goldenRaccoonAgentRuns.length;
  }

  if (memoryStore.__goldenRaccoonRecommendations && !targetNetwork) {
    const before = memoryStore.__goldenRaccoonRecommendations.length;
    memoryStore.__goldenRaccoonRecommendations = memoryStore.__goldenRaccoonRecommendations.filter(
      (r) => !matchesWalletAddress(r.walletAddress, canonicalWallet)
    );
    memoryRecordsRemoved += before - memoryStore.__goldenRaccoonRecommendations.length;
  }

  if (memoryStore.__goldenRaccoonApprovals) {
    const before = memoryStore.__goldenRaccoonApprovals.length;
    memoryStore.__goldenRaccoonApprovals = memoryStore.__goldenRaccoonApprovals.filter(
      (r) => !matchesWalletAddress(r.walletAddress, canonicalWallet, r.network, targetNetwork)
    );
    memoryRecordsRemoved += before - memoryStore.__goldenRaccoonApprovals.length;
  }

  if (memoryStore.__goldenRaccoonUserRules && !targetNetwork) {
    const before = memoryStore.__goldenRaccoonUserRules.length;
    memoryStore.__goldenRaccoonUserRules = memoryStore.__goldenRaccoonUserRules.filter(
      (r) => !matchesWalletAddress(r.walletAddress, canonicalWallet)
    );
    memoryRecordsRemoved += before - memoryStore.__goldenRaccoonUserRules.length;
  }

  if (memoryStore.__goldenRaccoonAlertRules && !targetNetwork) {
    const before = memoryStore.__goldenRaccoonAlertRules.length;
    memoryStore.__goldenRaccoonAlertRules = memoryStore.__goldenRaccoonAlertRules.filter(
      (r) => !matchesWalletAddress(r.walletAddress, canonicalWallet)
    );
    memoryRecordsRemoved += before - memoryStore.__goldenRaccoonAlertRules.length;
  }

  if (memoryStore.__goldenRaccoonAlertObservations && !targetNetwork) {
    const before = memoryStore.__goldenRaccoonAlertObservations.length;
    memoryStore.__goldenRaccoonAlertObservations = memoryStore.__goldenRaccoonAlertObservations.filter(
      (r) => !matchesWalletAddress(r.walletAddress, canonicalWallet)
    );
    memoryRecordsRemoved += before - memoryStore.__goldenRaccoonAlertObservations.length;
  }

  if (memoryStore.__goldenRaccoonAlerts && !targetNetwork) {
    const before = memoryStore.__goldenRaccoonAlerts.length;
    memoryStore.__goldenRaccoonAlerts = memoryStore.__goldenRaccoonAlerts.filter(
      (r) => !matchesWalletAddress(r.walletAddress, canonicalWallet)
    );
    memoryRecordsRemoved += before - memoryStore.__goldenRaccoonAlerts.length;
  }

  if (memoryStore.__goldenRaccoonAlertDeliveries && !targetNetwork) {
    const before = memoryStore.__goldenRaccoonAlertDeliveries.length;
    memoryStore.__goldenRaccoonAlertDeliveries = memoryStore.__goldenRaccoonAlertDeliveries.filter(
      (r) => !matchesWalletAddress(r.walletAddress, canonicalWallet)
    );
    memoryRecordsRemoved += before - memoryStore.__goldenRaccoonAlertDeliveries.length;
  }

  if (memoryStore.__goldenRaccoonWatchlistEntries && !targetNetwork) {
    const before = memoryStore.__goldenRaccoonWatchlistEntries.length;
    memoryStore.__goldenRaccoonWatchlistEntries = memoryStore.__goldenRaccoonWatchlistEntries.filter(
      (r) => !matchesWalletAddress(r.walletAddress, canonicalWallet)
    );
    memoryRecordsRemoved += before - memoryStore.__goldenRaccoonWatchlistEntries.length;
  }

  if (memoryStore.__goldenRaccoonWatchlistScanRuns && !targetNetwork) {
    const before = memoryStore.__goldenRaccoonWatchlistScanRuns.length;
    memoryStore.__goldenRaccoonWatchlistScanRuns = memoryStore.__goldenRaccoonWatchlistScanRuns.filter(
      (r) => !matchesWalletAddress(r.walletAddress, canonicalWallet)
    );
    memoryRecordsRemoved += before - memoryStore.__goldenRaccoonWatchlistScanRuns.length;
  }

  if (memoryStore.__goldenRaccoonDiscoveryAlerts && !targetNetwork) {
    const before = memoryStore.__goldenRaccoonDiscoveryAlerts.length;
    memoryStore.__goldenRaccoonDiscoveryAlerts = memoryStore.__goldenRaccoonDiscoveryAlerts.filter(
      (r) => !matchesWalletAddress(r.walletAddress, canonicalWallet)
    );
    memoryRecordsRemoved += before - memoryStore.__goldenRaccoonDiscoveryAlerts.length;
  }

  if (memoryStore.__goldenRaccoonTransactions) {
    for (const tx of memoryStore.__goldenRaccoonTransactions) {
      if (matchesWalletAddress(tx.walletAddress, canonicalWallet, tx.network, targetNetwork)) {
        tx.walletAddress = "";
        tx.sourceAccount = undefined;
        memoryAuditRecordsUnlinked++;
      }
    }
  }

  if (memoryStore.__goldenRaccoonX402PaymentReceipts) {
    for (const rec of memoryStore.__goldenRaccoonX402PaymentReceipts) {
      if (matchesWalletAddress(rec.walletAddress, canonicalWallet, rec.network, targetNetwork) || matchesWalletAddress(rec.payer, canonicalWallet, rec.network, targetNetwork)) {
        rec.walletAddress = undefined;
        rec.payer = undefined;
        memoryAuditRecordsUnlinked++;
      }
    }
  }

  let pgResult = { deletedCount: 0, unlinkedAuditCount: 0 };
  try {
    pgResult = await deleteWalletDataFromPg(canonicalWallet, targetNetwork, targetChainFamily);
  } catch {
    // best-effort PG deletion
  }

  return {
    ok: true,
    deletedAt: new Date().toISOString(),
    walletAddress: canonicalWallet,
    network: targetNetwork,
    chainFamily: targetChainFamily,
    memoryRecordsRemoved,
    memoryAuditRecordsUnlinked,
    portfolioCacheEvicted,
    pgResult,
  };
}
export async function removeTransactionRecordByHash(hash: string): Promise<boolean> {
  if (await persistentReadsEnabled()) {
    const removed = await persistentStore.removeTransactionRecordByHash(hash);
    if (removed) await afterPersistentWrite();
    const records = getTransactions();
    const index = records.findIndex((r) => r.hash.toLowerCase() === hash.toLowerCase());
    if (index >= 0) records.splice(index, 1);
    return removed;
  }

  const records = getTransactions();
  const index = records.findIndex((r) => r.hash.toLowerCase() === hash.toLowerCase());
  if (index < 0) return false;
  records.splice(index, 1);
  return true;
}


export async function addWatchlistEntriesBulk(inputs: CreateWatchlistInput[]): Promise<{ appliedCount: number }> {
  if (inputs.length === 0) return { appliedCount: 0 };
  
  const entries: WatchlistEntry[] = [];
  const existingStore = await listWatchlistEntries();
  const added: WatchlistEntry[] = [];

  for (const input of inputs) {
    const normalizedWallet = input.walletAddress.trim();
    const existing = existingStore.find(
      (entry) =>
        entry.walletAddress.toLowerCase() === normalizedWallet.toLowerCase() &&
        entry.identityKey === input.identityKey,
    );

    if (existing) {
      continue;
    }

    const entry: WatchlistEntry = {
      id: createRecordId("watch"),
      walletAddress: normalizedWallet,
      identityKey: input.identityKey,
      chain: input.chain,
      network: input.network,
      contractAddress: input.contractAddress,
      pairAddress: input.pairAddress,
      symbol: input.symbol,
      tokenName: input.tokenName,
      assetKey: input.assetKey,
      issuer: input.issuer,
      assetType: input.assetType,
      source: input.source,
      note: input.note,
      createdAt: new Date().toISOString(),
    };
    added.push(entry);
  }

  if (added.length > 0) {
    if (await persistentReadsEnabled()) {
      for (const entry of added) {
        await persistentStore.addWatchlistEntry(entry);
      }
      await afterPersistentWrite();
    } else {
      mirrorWatchlistEntryWriteBulk(added);
    }
    getWatchlistEntries().unshift(...added);
    for (const entry of added) invalidateWalletCache(entry.walletAddress);
  }

  return { appliedCount: added.length };
}

export function computeBuyRiskTrend(walletAddress?: string, limit?: number) { return []; }
export function computePerAgentTrends(walletAddress?: string) { return []; }
export function getDecisionDetail(id: string) { return null; }
export function getSourceSnapshotDetails(id: string) { return null; }
export function listAgentRunRecordsPaginated() { return { data: [], nextCursor: null }; }
export function listRecommendationRecordsPaginated() { return { data: [], nextCursor: null }; }

// ─────────────────────────────────────────────────────────────────────────────
// Retention / Erasure public API
// ─────────────────────────────────────────────────────────────────────────────

export {
  eraseWalletData,
} from "@/server/privacy/retention/erase";

export {
  checkErasureResidue,
  checkFullErasureResidue,
} from "@/server/privacy/retention/residue";

export {
  verifyErasureReceipt,
  buildErasureReceipt,
  createErasureReceipt,
} from "@/server/privacy/retention/receipt";

export {
  RETENTION_POLICIES,
  getTablePolicy,
} from "@/server/privacy/retention/policy";

export {
  runRetentionPurge,
  purgeExpiredMemoryData,
} from "@/server/privacy/retention/purge";
