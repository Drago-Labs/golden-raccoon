import type {
  AgentRunRecord,
  Alert,
  AlertDelivery,
  AlertObservation,
  AlertRule,
  ChainFamily,
  NotificationPreferences,
  RecommendationRecord,
  StorageCounts,
  TransactionLifecycleEvent,
  TransactionLifecycleStatus,
  TransactionObservation,
  TransactionRecord,
  WatchlistEntry,
  WatchlistScanRun,
} from "@/server/types";
import { isTransactionHashForChain } from "@/lib/chainIdentity";
import {
  __rowMappers,
  getPostgresStorageAdapter,
} from "@/server/storage/postgresAdapter";

function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string" && value.trim()) return value;
  return new Date().toISOString();
}

function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.length > 0) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function toJson(value: unknown): unknown {
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }
  return value;
}

function adapter() {
  return getPostgresStorageAdapter();
}

export function isPersistentStorageConfigured() {
  return getPostgresStorageAdapter().isConfigured();
}

export async function ensurePersistentStorageReady() {
  const pg = adapter();
  if (!pg.isConfigured()) return { ok: false, detail: "no DATABASE_URL configured" };
  return pg.connect();
}

function canonicalizeTransactionHash(hash: string, family: ChainFamily = "evm") {
  const trimmed = hash.trim();
  return family === "stellar" ? trimmed.toUpperCase() : trimmed.toLowerCase();
}

function mapTransactionRow(row: Record<string, unknown>): TransactionRecord {
  const hash = typeof row.tx_hash === "string" ? row.tx_hash : "";
  const family: ChainFamily = row.chain_family === "stellar" ? "stellar" : "evm";
  const lifecycleStatusVal = String(row.lifecycle_status ?? row.status ?? "prepared") as TransactionLifecycleStatus;
  return {
    hash,
    chainFamily: family,
    network: String(row.network ?? ""),
    walletAddress: typeof row.wallet_address === "string" ? row.wallet_address : undefined,
    sourceAccount: typeof row.source_account === "string" ? row.source_account : undefined,
    type: (typeof row.type === "string" ? row.type : "swap") as TransactionRecord["type"],
    asset: String(row.asset ?? ""),
    valueUsd: toNumber(row.value_usd),
    decisionAction: typeof row.decision_action === "string" ? row.decision_action as TransactionRecord["decisionAction"] : undefined,
    decisionId: typeof row.decision_id === "string" ? row.decision_id : undefined,
    lifecycleStatus: lifecycleStatusVal,
    status: lifecycleStatusVal,
    userApproved: Boolean(row.user_approved),
    simulationStatus: typeof row.simulation_status === "string" ? row.simulation_status as TransactionRecord["simulationStatus"] : undefined,
    policyStatus: row.policy_status ? toJson(row.policy_status) as TransactionRecord["policyStatus"] : undefined,
    expectedEffects: row.expected_effects ? toJson(row.expected_effects) as TransactionRecord["expectedEffects"] : undefined,
    idempotencyKey: typeof row.idempotency_key === "string" ? row.idempotency_key : undefined,
    explorerUrl: typeof row.explorer_url === "string" ? row.explorer_url : undefined,
    failureReason: typeof row.failure_reason === "string" ? row.failure_reason : undefined,
    submittedAt: row.submitted_at ? toIso(row.submitted_at) : undefined,
    terminalAt: row.terminal_at ? toIso(row.terminal_at) : undefined,
    lastPolledAt: row.last_polled_at ? toIso(row.last_polled_at) : undefined,
    createdAt: toIso(row.created_at),
    stellarDetails: row.envelope_xdr ? {
      envelopeXdr: typeof row.envelope_xdr === "string" ? row.envelope_xdr : undefined,
      sequence: typeof row.sequence === "string" ? row.sequence : undefined,
      feeCharged: typeof row.fee_charged === "number" ? row.fee_charged : undefined,
      operationCount: typeof row.operation_count === "number" ? row.operation_count : undefined,
      ledger: typeof row.ledger === "number" ? row.ledger : undefined,
      resultXdr: typeof row.result_xdr === "string" ? row.result_xdr : undefined,
      trustlineAsset: typeof row.trustline_asset === "string" ? row.trustline_asset : undefined,
    } : undefined,
  };
}

function mapTransactionEventRow(row: Record<string, unknown>): TransactionLifecycleEvent {
  return {
    id: typeof row.id === "string" ? row.id : String(row.id ?? ""),
    hash: typeof row.transaction_hash === "string" ? row.transaction_hash : "",
    event: String(row.event ?? "prepared") as TransactionLifecycleEvent["event"],
    detail: row.detail ? toJson(row.detail) as Record<string, unknown> : undefined,
    provider: typeof row.provider === "string" ? row.provider : undefined,
    providerUrl: typeof row.provider_url === "string" ? row.provider_url : undefined,
    occurredAt: toIso(row.occurred_at),
  };
}

function mapTransactionObservationRow(row: Record<string, unknown>): TransactionObservation {
  return {
    id: typeof row.id === "string" ? row.id : "",
    hash: typeof row.transaction_hash === "string" ? row.transaction_hash : "",
    evidenceKey: typeof row.evidence_key === "string" ? row.evidence_key : "",
    chainFamily: row.chain_family === "stellar" ? "stellar" : "evm",
    network: typeof row.network === "string" ? row.network : "",
    provider: typeof row.provider === "string" ? row.provider : "",
    providerUrl: typeof row.provider_url === "string" ? row.provider_url : undefined,
    status: (typeof row.status === "string" ? row.status : "pending") as TransactionObservation["status"],
    confirmations: toNumber(row.confirmations),
    requiredConfirmations: toNumber(row.required_confirmations, 1),
    observedAt: toIso(row.observed_at),
    blockHash: typeof row.block_hash === "string" ? row.block_hash : undefined,
    replacementHash: typeof row.replacement_hash === "string" ? row.replacement_hash : undefined,
    detail: typeof row.detail === "string" ? row.detail : undefined,
  };
}

function mapAgentRunRow(row: Record<string, unknown>): AgentRunRecord {
  const results = toJson(row.results);
  const targetToken = toJson(row.target_token) ?? toJson(row.target_token_data);
  const sourceStatuses = toJson(row.source_statuses);
  return {
    id: typeof row.id === "string" ? row.id : String(row.id ?? ""),
    walletAddress: typeof row.wallet_address === "string" ? row.wallet_address : "",
    mode: typeof row.mode === "string" ? row.mode as AgentRunRecord["mode"] : undefined,
    targetToken: targetToken && typeof targetToken === "object" ? targetToken as AgentRunRecord["targetToken"] : (
      row.target_symbol || row.target_address
        ? {
            symbol: typeof row.target_symbol === "string" ? row.target_symbol : undefined,
            name: typeof row.target_name === "string" ? row.target_name : undefined,
            tokenAddress: typeof row.target_address === "string" ? row.target_address : undefined,
            chain: typeof row.target_chain === "string" ? row.target_chain : undefined,
          }
        : undefined
    ),
    status: (typeof row.status === "string" ? row.status : "failed") as AgentRunRecord["status"],
    recommendation: (typeof row.recommendation === "string" ? row.recommendation : "manual_review") as AgentRunRecord["recommendation"],
    decisionScore: toNumber(row.decision_score, 50),
    confidence: toNumber(row.confidence),
    summary: typeof row.summary === "string" ? row.summary : "",
    results: Array.isArray(results) ? results as AgentRunRecord["results"] : [],
    sourceStatuses: Array.isArray(sourceStatuses) ? sourceStatuses as AgentRunRecord["sourceStatuses"] : [],
    inputSnapshot: (toJson(row.input_snapshot) ?? {}) as Record<string, unknown>,
    userAction: (typeof row.user_action === "string" ? row.user_action : "pending") as AgentRunRecord["userAction"],
    createdAt: toIso(row.created_at),
  };
}

function mapRecommendationRow(row: Record<string, unknown>): RecommendationRecord {
  return {
    id: typeof row.id === "string" ? row.id : String(row.id ?? ""),
    runId: typeof row.run_id === "string" ? row.run_id : undefined,
    walletAddress: typeof row.wallet_address === "string" ? row.wallet_address : "",
    action: (typeof row.action === "string" ? row.action : "manual_review") as RecommendationRecord["action"],
    decisionScore: toNumber(row.decision_score),
    confidence: toNumber(row.confidence),
    summary: typeof row.summary === "string" ? row.summary : "",
    createdAt: toIso(row.created_at),
  };
}

function mapNotificationPreferencesRow(row: Record<string, unknown>): NotificationPreferences {
  const prefs = (toJson(row.prefs) ?? {}) as Partial<NotificationPreferences>;
  return {
    id: typeof row.id === "string" ? row.id : undefined,
    walletAddress: typeof row.wallet_address === "string" ? row.wallet_address.toLowerCase() : "",
    chainFamily: row.chain_family === "stellar" ? "stellar" : "evm",
    network: typeof row.network === "string" ? row.network : "legacy-evm",
    channels: prefs.channels ?? ({} as NotificationPreferences["channels"]),
    quietHours: prefs.quietHours ?? { enabled: false, start: "22:00", end: "07:00", timeZone: "UTC" },
    digestCadence: prefs.digestCadence ?? "off",
    dedupeWindowMinutes: prefs.dedupeWindowMinutes ?? 60,
    updatedAt: toIso(row.updated_at),
  };
}

export const persistentStore = {
  async listAlertRules(walletAddress?: string): Promise<AlertRule[]> {
    const rows = walletAddress
      ? await (await adapter()).queryRows(
          "SELECT * FROM alert_rules WHERE LOWER(wallet_address) = LOWER($1) ORDER BY created_at DESC",
          [walletAddress],
        )
      : await (await adapter()).queryRows("SELECT * FROM alert_rules ORDER BY created_at DESC");
    return rows.map((row) => __rowMappers.rule(row));
  },

  async getAlertRule(id: string): Promise<AlertRule | undefined> {
    const rows = await (await adapter()).queryRows("SELECT * FROM alert_rules WHERE id = $1", [id]);
    return rows[0] ? __rowMappers.rule(rows[0]) : undefined;
  },

  async upsertAlertRule(rule: AlertRule): Promise<void> {
    await (await adapter()).executeWrite(
      `INSERT INTO alert_rules (id, wallet_address, trigger_type, observation_key, threshold, hysteresis, cooldown_minutes, direction, severity, enabled, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       ON CONFLICT (id) DO UPDATE SET
         wallet_address = EXCLUDED.wallet_address,
         trigger_type = EXCLUDED.trigger_type,
         observation_key = EXCLUDED.observation_key,
         threshold = EXCLUDED.threshold,
         hysteresis = EXCLUDED.hysteresis,
         cooldown_minutes = EXCLUDED.cooldown_minutes,
         direction = EXCLUDED.direction,
         severity = EXCLUDED.severity,
         enabled = EXCLUDED.enabled,
         updated_at = EXCLUDED.updated_at`,
      [
        rule.id,
        rule.walletAddress,
        rule.triggerType,
        rule.observationKey ?? null,
        rule.threshold,
        rule.hysteresis,
        rule.cooldownMinutes,
        rule.direction ?? "high_is_bad",
        rule.severity,
        rule.enabled,
        rule.createdAt,
        rule.updatedAt,
      ],
    );
  },

  async deleteAlertRule(id: string, walletAddress?: string): Promise<boolean> {
    const deleted = walletAddress
      ? await (await adapter()).executeWrite(
          "DELETE FROM alert_rules WHERE id = $1 AND LOWER(wallet_address) = LOWER($2)",
          [id, walletAddress],
        )
      : await (await adapter()).executeWrite("DELETE FROM alert_rules WHERE id = $1", [id]);
    return deleted > 0;
  },

  async listAlertObservations(walletAddress?: string, limit = 200): Promise<AlertObservation[]> {
    const rows = walletAddress
      ? await (await adapter()).queryRows(
          "SELECT * FROM alert_observations WHERE LOWER(wallet_address) = LOWER($1) ORDER BY created_at DESC LIMIT $2",
          [walletAddress, limit],
        )
      : await (await adapter()).queryRows("SELECT * FROM alert_observations ORDER BY created_at DESC LIMIT $1", [limit]);
    return rows.map((row) => __rowMappers.observation(row));
  },

  async createAlertObservation(observation: AlertObservation): Promise<void> {
    await (await adapter()).executeWrite(
      `INSERT INTO alert_observations (id, wallet_address, trigger_type, observation_key, value, direction, evidence, incomplete_data, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9)
       ON CONFLICT (id) DO NOTHING`,
      [
        observation.id,
        observation.walletAddress,
        observation.triggerType,
        observation.observationKey,
        observation.value,
        observation.direction,
        JSON.stringify(observation.evidence ?? {}),
        observation.incompleteData ?? false,
        observation.createdAt,
      ],
    );
  },

  async listAlerts(walletAddress?: string, status?: Alert["status"], limit = 200): Promise<Alert[]> {
    const clauses: string[] = [];
    const values: unknown[] = [];
    if (walletAddress) {
      values.push(walletAddress);
      clauses.push(`LOWER(wallet_address) = LOWER($${values.length})`);
    }
    if (status) {
      values.push(status);
      clauses.push(`status = $${values.length}`);
    }
    values.push(limit);
    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const rows = await (await adapter()).queryRows(
      `SELECT * FROM alerts ${where} ORDER BY triggered_at DESC LIMIT $${values.length}`,
      values,
    );
    return rows.map((row) => __rowMappers.alert(row));
  },

  async getAlert(id: string, walletAddress?: string): Promise<Alert | undefined> {
    const rows = walletAddress
      ? await (await adapter()).queryRows(
          "SELECT * FROM alerts WHERE id = $1 AND LOWER(wallet_address) = LOWER($2)",
          [id, walletAddress],
        )
      : await (await adapter()).queryRows("SELECT * FROM alerts WHERE id = $1", [id]);
    return rows[0] ? __rowMappers.alert(rows[0]) : undefined;
  },

  async createAlert(alert: Alert): Promise<void> {
    await (await adapter()).executeWrite(
      `INSERT INTO alerts (id, wallet_address, rule_id, trigger_type, observation_key, status, severity, message, before_value, after_value, evidence_before, evidence_after, evidence_data, triggered_at, recovered_at, acknowledged_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb,$13::jsonb,$14,$15,$16)
       ON CONFLICT (id) DO UPDATE SET
         status = EXCLUDED.status,
         severity = EXCLUDED.severity,
         message = EXCLUDED.message,
         before_value = EXCLUDED.before_value,
         after_value = EXCLUDED.after_value,
         evidence_before = EXCLUDED.evidence_before,
         evidence_after = EXCLUDED.evidence_after,
         evidence_data = EXCLUDED.evidence_data,
         recovered_at = EXCLUDED.recovered_at,
         acknowledged_at = EXCLUDED.acknowledged_at`,
      [
        alert.id,
        alert.walletAddress,
        alert.ruleId,
        alert.triggerType,
        alert.observationKey,
        alert.status,
        alert.severity,
        alert.message,
        alert.beforeValue,
        alert.afterValue,
        JSON.stringify(alert.evidenceBefore ?? {}),
        JSON.stringify(alert.evidenceAfter ?? {}),
        JSON.stringify(alert.evidenceData ?? {}),
        alert.triggeredAt,
        alert.recoveredAt ?? null,
        alert.acknowledgedAt ?? null,
      ],
    );
  },

  async listAlertDeliveries(alertId?: string, walletAddress?: string): Promise<AlertDelivery[]> {
    const clauses: string[] = [];
    const values: unknown[] = [];
    if (alertId) {
      values.push(alertId);
      clauses.push(`alert_id = $${values.length}`);
    }
    if (walletAddress) {
      values.push(walletAddress);
      clauses.push(`LOWER(wallet_address) = LOWER($${values.length})`);
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const rows = await (await adapter()).queryRows(
      `SELECT * FROM alert_deliveries ${where} ORDER BY created_at DESC`,
      values,
    );
    return rows.map((row) => __rowMappers.delivery(row));
  },

  async createAlertDelivery(delivery: AlertDelivery): Promise<void> {
    await (await adapter()).executeWrite(
      `INSERT INTO alert_deliveries (id, alert_id, wallet_address, channel, status, error_detail, sanitized_payload, attempt_count, created_at, sent_at, idempotency_key, provider_message_id, next_retry_at, last_attempt_at, terminal)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,$12,$13,$14,$15)
       ON CONFLICT (id) DO UPDATE SET
         status = EXCLUDED.status,
         error_detail = EXCLUDED.error_detail,
         sent_at = EXCLUDED.sent_at,
         attempt_count = EXCLUDED.attempt_count,
         provider_message_id = EXCLUDED.provider_message_id,
         next_retry_at = EXCLUDED.next_retry_at,
         last_attempt_at = EXCLUDED.last_attempt_at,
         terminal = EXCLUDED.terminal`,
      [
        delivery.id,
        delivery.alertId,
        delivery.walletAddress,
        delivery.channel,
        delivery.status,
        delivery.errorDetail ?? null,
        JSON.stringify(delivery.sanitizedPayload ?? {}),
        delivery.attemptCount,
        delivery.createdAt,
        delivery.sentAt ?? null,
        delivery.idempotencyKey ?? null,
        delivery.providerMessageId ?? null,
        delivery.nextRetryAt ?? null,
        delivery.lastAttemptAt ?? null,
        delivery.terminal ?? false,
      ],
    );
  },

  async getNotificationPreferences(scope: {
    walletAddress: string;
    chainFamily: "evm" | "stellar";
    network: string;
  }): Promise<NotificationPreferences | undefined> {
    const rows = await (await adapter()).queryRows(
      `SELECT * FROM notification_preferences
       WHERE LOWER(wallet_address) = LOWER($1) AND chain_family = $2 AND network = $3`,
      [scope.walletAddress, scope.chainFamily, scope.network],
    );
    return rows[0] ? mapNotificationPreferencesRow(rows[0]) : undefined;
  },

  async listNotificationPreferences(walletAddress?: string): Promise<NotificationPreferences[]> {
    const rows = walletAddress
      ? await (await adapter()).queryRows(
          "SELECT * FROM notification_preferences WHERE LOWER(wallet_address) = LOWER($1) ORDER BY updated_at DESC",
          [walletAddress],
        )
      : await (await adapter()).queryRows("SELECT * FROM notification_preferences ORDER BY updated_at DESC");
    return rows.map(mapNotificationPreferencesRow);
  },

  async upsertNotificationPreferences(prefs: NotificationPreferences): Promise<void> {
    const payload = {
      channels: prefs.channels ?? {},
      quietHours: prefs.quietHours,
      digestCadence: prefs.digestCadence,
      dedupeWindowMinutes: prefs.dedupeWindowMinutes,
    };
    await (await adapter()).executeWrite(
      `INSERT INTO notification_preferences (id, wallet_address, chain_family, network, prefs, updated_at)
       VALUES ($1,$2,$3,$4,$5::jsonb,$6)
       ON CONFLICT (id) DO UPDATE SET
         wallet_address = EXCLUDED.wallet_address,
         chain_family = EXCLUDED.chain_family,
         network = EXCLUDED.network,
         prefs = EXCLUDED.prefs,
         updated_at = EXCLUDED.updated_at`,
      [prefs.id, prefs.walletAddress, prefs.chainFamily, prefs.network, JSON.stringify(payload), prefs.updatedAt],
    );
  },

  async deleteNotificationPreferences(id: string): Promise<boolean> {
    const deleted = await (await adapter()).executeWrite("DELETE FROM notification_preferences WHERE id = $1", [id]);
    return deleted > 0;
  },

  async listAgentRunRecords(walletAddress?: string): Promise<AgentRunRecord[]> {
    const rows = walletAddress
      ? await (await adapter()).queryRows(
          "SELECT * FROM agent_runs WHERE LOWER(wallet_address) = LOWER($1) ORDER BY created_at DESC",
          [walletAddress],
        )
      : await (await adapter()).queryRows("SELECT * FROM agent_runs ORDER BY created_at DESC");
    return rows.map(mapAgentRunRow);
  },

  async getAgentRunRecord(id: string): Promise<AgentRunRecord | undefined> {
    const rows = await (await adapter()).queryRows("SELECT * FROM agent_runs WHERE id = $1", [id]);
    return rows[0] ? mapAgentRunRow(rows[0]) : undefined;
  },

  async createAgentRunRecord(record: AgentRunRecord): Promise<void> {
    await (await adapter()).executeWrite(
      `INSERT INTO agent_runs (
         id, wallet_address, mode, input_snapshot, target_symbol, target_name, target_address, target_chain,
         target_token, status, recommendation, decision_score, confidence, summary, source_statuses,
         user_action, created_at, results
       ) VALUES ($1,$2,$3,$4::jsonb,$5,$6,$7,$8,$9::jsonb,$10,$11,$12,$13,$14,$15::jsonb,$16,$17,$18::jsonb)
       ON CONFLICT (id) DO UPDATE SET
         status = EXCLUDED.status,
         recommendation = EXCLUDED.recommendation,
         decision_score = EXCLUDED.decision_score,
         confidence = EXCLUDED.confidence,
         summary = EXCLUDED.summary,
         source_statuses = EXCLUDED.source_statuses,
         user_action = EXCLUDED.user_action,
         results = EXCLUDED.results,
         input_snapshot = EXCLUDED.input_snapshot,
         target_token = EXCLUDED.target_token`,
      [
        record.id,
        record.walletAddress,
        record.mode ?? null,
        JSON.stringify(record.inputSnapshot ?? {}),
        record.targetToken?.symbol ?? null,
        record.targetToken?.name ?? null,
        record.targetToken?.tokenAddress ?? null,
        record.targetToken?.chain ?? null,
        JSON.stringify(record.targetToken ?? null),
        record.status,
        record.recommendation,
        record.decisionScore,
        record.confidence,
        record.summary,
        JSON.stringify(record.sourceStatuses ?? []),
        record.userAction ?? "pending",
        record.createdAt,
        JSON.stringify(record.results ?? []),
      ],
    );
  },

  async listRecommendationRecords(walletAddress?: string): Promise<RecommendationRecord[]> {
    const rows = walletAddress
      ? await (await adapter()).queryRows(
          "SELECT * FROM recommendations WHERE LOWER(wallet_address) = LOWER($1) ORDER BY created_at DESC",
          [walletAddress],
        )
      : await (await adapter()).queryRows("SELECT * FROM recommendations ORDER BY created_at DESC");
    return rows.map(mapRecommendationRow);
  },

  async createRecommendationRecord(record: RecommendationRecord): Promise<void> {
    await (await adapter()).executeWrite(
      `INSERT INTO recommendations (id, run_id, wallet_address, action, decision_score, confidence, summary, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (id) DO NOTHING`,
      [
        record.id,
        record.runId ?? null,
        record.walletAddress,
        record.action,
        record.decisionScore,
        record.confidence,
        record.summary,
        record.createdAt,
      ],
    );
  },

  async listTransactionRecords(walletAddress?: string): Promise<TransactionRecord[]> {
    const rows = walletAddress
      ? await (await adapter()).queryRows(
          "SELECT * FROM transactions WHERE LOWER(wallet_address) = LOWER($1) ORDER BY created_at DESC",
          [walletAddress],
        )
      : await (await adapter()).queryRows("SELECT * FROM transactions ORDER BY created_at DESC");
    return rows.map(mapTransactionRow);
  },

  async getTransactionRecord(hash: string): Promise<TransactionRecord | undefined> {
    const family: ChainFamily = isTransactionHashForChain(hash, "evm")
      ? "evm"
      : isTransactionHashForChain(hash, "stellar")
        ? "stellar"
        : "evm";
    return this.getTransactionRecordForFamily(hash, family);
  },

  async getTransactionRecordForFamily(hash: string, family: ChainFamily): Promise<TransactionRecord | undefined> {
    const normalized = canonicalizeTransactionHash(hash, family);
    const rows = await (await adapter()).queryRows(
      "SELECT * FROM transactions WHERE LOWER(tx_hash) = LOWER($1) OR tx_hash = $2",
      [normalized, hash.trim()],
    );
    return rows[0] ? mapTransactionRow(rows[0]) : undefined;
  },

  async getTransactionRecordByIdempotencyKey(walletAddress: string, idempotencyKey: string): Promise<TransactionRecord | undefined> {
    if (!idempotencyKey) return undefined;
    const rows = await (await adapter()).queryRows(
      "SELECT * FROM transactions WHERE idempotency_key = $1 AND LOWER(wallet_address) = LOWER($2)",
      [idempotencyKey, walletAddress],
    );
    return rows[0] ? mapTransactionRow(rows[0]) : undefined;
  },

  async createTransactionRecord(record: TransactionRecord): Promise<void> {
    await (await adapter()).executeWrite(
      `INSERT INTO transactions (
         tx_hash, wallet_address, decision_id, decision_action, type, asset, value_usd,
         status, lifecycle_status, chain_family, source_account, expected_effects,
         idempotency_key, explorer_url, failure_reason, network, user_approved,
         simulation_status, policy_status, submitted_at, terminal_at, last_polled_at, created_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13,$14,$15,$16,$17,$18,$19::jsonb,$20,$21,$22,$23)
       ON CONFLICT (tx_hash) DO UPDATE SET
         status = EXCLUDED.status,
         lifecycle_status = EXCLUDED.lifecycle_status,
         failure_reason = EXCLUDED.failure_reason,
         terminal_at = EXCLUDED.terminal_at,
         last_polled_at = EXCLUDED.last_polled_at,
         explorer_url = EXCLUDED.explorer_url,
         policy_status = EXCLUDED.policy_status,
         wallet_address = EXCLUDED.wallet_address`,
      [
        record.hash,
        record.walletAddress ?? "",
        record.decisionId ?? null,
        record.decisionAction ?? null,
        record.type,
        record.asset,
        record.valueUsd,
        record.lifecycleStatus,
        record.lifecycleStatus,
        record.chainFamily,
        record.sourceAccount ?? null,
        JSON.stringify(record.expectedEffects ?? []),
        record.idempotencyKey ?? null,
        record.explorerUrl ?? null,
        record.failureReason ?? null,
        record.network,
        record.userApproved ?? false,
        record.simulationStatus ?? null,
        JSON.stringify(record.policyStatus ?? {}),
        record.submittedAt ?? null,
        record.terminalAt ?? null,
        record.lastPolledAt ?? null,
        record.createdAt,
      ],
    );
  },

  async removeTransactionRecordByHash(hash: string): Promise<boolean> {
    const deleted = await (await adapter()).executeWrite(
      "DELETE FROM transactions WHERE LOWER(tx_hash) = LOWER($1)",
      [hash],
    );
    return deleted > 0;
  },

  async listTransactionLifecycleEvents(hash: string): Promise<TransactionLifecycleEvent[]> {
    const rows = await (await adapter()).queryRows(
      "SELECT * FROM transaction_lifecycle_events WHERE LOWER(transaction_hash) = LOWER($1) ORDER BY occurred_at DESC",
      [hash],
    );
    return rows.map(mapTransactionEventRow);
  },

  async createTransactionLifecycleEvent(event: TransactionLifecycleEvent): Promise<void> {
    await (await adapter()).executeWrite(
      `INSERT INTO transaction_lifecycle_events (id, transaction_hash, event, detail, provider, provider_url, occurred_at)
       VALUES ($1,$2,$3,$4::jsonb,$5,$6,$7)`,
      [
        event.id,
        event.hash,
        event.event,
        JSON.stringify(event.detail ?? {}),
        event.provider ?? null,
        event.providerUrl ?? null,
        event.occurredAt,
      ],
    );
  },

  async listTransactionObservations(hash: string): Promise<TransactionObservation[]> {
    const rows = await (await adapter()).queryRows(
      "SELECT * FROM transaction_observations WHERE LOWER(transaction_hash) = LOWER($1) ORDER BY observed_at DESC",
      [hash],
    );
    return rows.map(mapTransactionObservationRow);
  },

  async createTransactionObservation(observation: TransactionObservation): Promise<void> {
    await (await adapter()).executeWrite(
      `INSERT INTO transaction_observations (
         id, transaction_hash, evidence_key, chain_family, network, provider, provider_url,
         status, confirmations, required_confirmations, observed_at, block_hash, replacement_hash, detail
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       ON CONFLICT (id) DO NOTHING`,
      [
        observation.id,
        observation.hash,
        observation.evidenceKey,
        observation.chainFamily,
        observation.network,
        observation.provider,
        observation.providerUrl ?? null,
        observation.status,
        observation.confirmations,
        observation.requiredConfirmations,
        observation.observedAt,
        observation.blockHash ?? null,
        observation.replacementHash ?? null,
        observation.detail ?? null,
      ],
    );
  },

  async listWatchlistEntries(walletAddress?: string): Promise<WatchlistEntry[]> {
    const rows = walletAddress
      ? await (await adapter()).queryRows(
          "SELECT * FROM watchlist_entries WHERE LOWER(wallet_address) = LOWER($1) ORDER BY created_at DESC",
          [walletAddress],
        )
      : await (await adapter()).queryRows("SELECT * FROM watchlist_entries ORDER BY created_at DESC");
    return rows.map((row) => __rowMappers.watchlistEntry(row));
  },

  async getWatchlistEntry(id: string): Promise<WatchlistEntry | undefined> {
    const rows = await (await adapter()).queryRows("SELECT * FROM watchlist_entries WHERE id = $1", [id]);
    return rows[0] ? __rowMappers.watchlistEntry(rows[0]) : undefined;
  },

  async addWatchlistEntry(entry: WatchlistEntry): Promise<void> {
    await (await adapter()).executeWrite(
      `INSERT INTO watchlist_entries (
         id, wallet_address, identity_key, chain, network,
         contract_address, pair_address, symbol, token_name, asset_key,
         issuer, asset_type, source, note, last_scanned_at,
         latest_scan_run_id, latest_classification, latest_score, latest_status, created_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
       ON CONFLICT (id) DO UPDATE SET
         wallet_address = EXCLUDED.wallet_address,
         identity_key = EXCLUDED.identity_key,
         chain = EXCLUDED.chain,
         network = EXCLUDED.network,
         contract_address = EXCLUDED.contract_address,
         pair_address = EXCLUDED.pair_address,
         symbol = EXCLUDED.symbol,
         token_name = EXCLUDED.token_name,
         asset_key = EXCLUDED.asset_key,
         issuer = EXCLUDED.issuer,
         asset_type = EXCLUDED.asset_type,
         source = EXCLUDED.source,
         note = EXCLUDED.note,
         last_scanned_at = EXCLUDED.last_scanned_at,
         latest_scan_run_id = EXCLUDED.latest_scan_run_id,
         latest_classification = EXCLUDED.latest_classification,
         latest_score = EXCLUDED.latest_score,
         latest_status = EXCLUDED.latest_status`,
      [
        entry.id,
        entry.walletAddress,
        entry.identityKey,
        entry.chain,
        entry.network ?? null,
        entry.contractAddress ?? null,
        entry.pairAddress ?? null,
        entry.symbol ?? null,
        entry.tokenName ?? null,
        entry.assetKey ?? null,
        entry.issuer ?? null,
        entry.assetType ?? null,
        entry.source,
        entry.note ?? null,
        entry.lastScannedAt ?? null,
        entry.latestScanRunId ?? null,
        entry.latestClassification ?? null,
        entry.latestScore ?? null,
        entry.latestStatus ?? null,
        entry.createdAt,
      ],
    );
  },

  async removeWatchlistEntry(id: string): Promise<boolean> {
    await (await adapter()).executeWrite("DELETE FROM watchlist_scan_runs WHERE entry_id = $1", [id]);
    await (await adapter()).executeWrite("DELETE FROM discovery_alerts WHERE entry_id = $1", [id]);
    const deleted = await (await adapter()).executeWrite("DELETE FROM watchlist_entries WHERE id = $1", [id]);
    return deleted > 0;
  },

  async listWatchlistScanRuns(entryId?: string): Promise<WatchlistScanRun[]> {
    const rows = entryId
      ? await (await adapter()).queryRows(
          "SELECT * FROM watchlist_scan_runs WHERE entry_id = $1 ORDER BY scanned_at DESC",
          [entryId],
        )
      : await (await adapter()).queryRows("SELECT * FROM watchlist_scan_runs ORDER BY scanned_at DESC");
    return rows.map((row) => __rowMappers.watchlistScanRun(row));
  },

  async addWatchlistScanRun(run: WatchlistScanRun): Promise<void> {
    await (await adapter()).executeWrite(
      `INSERT INTO watchlist_scan_runs (
         id, entry_id, wallet_address, identity_key, agent_run_id,
         classification, classification_reasons, confidence, score,
         source_lineage, missing_data, risk_report, status, previous_run_id, scanned_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10::jsonb,$11::jsonb,$12::jsonb,$13,$14,$15)
       ON CONFLICT (id) DO UPDATE SET
         classification = EXCLUDED.classification,
         classification_reasons = EXCLUDED.classification_reasons,
         confidence = EXCLUDED.confidence,
         score = EXCLUDED.score,
         source_lineage = EXCLUDED.source_lineage,
         missing_data = EXCLUDED.missing_data,
         risk_report = EXCLUDED.risk_report,
         status = EXCLUDED.status`,
      [
        run.id,
        run.entryId,
        run.walletAddress,
        run.identityKey,
        run.agentRunId ?? null,
        run.classification,
        JSON.stringify(run.classificationReasons),
        run.confidence,
        run.score,
        JSON.stringify(run.sourceLineage),
        JSON.stringify(run.missingData),
        run.riskReport ? JSON.stringify(run.riskReport) : null,
        run.status,
        run.previousRunId ?? null,
        run.scannedAt,
      ],
    );
  },

  async updateWatchlistEntryLatestScan(
    id: string,
    update: {
      classification: WatchlistEntry["latestClassification"];
      score: number;
      scannedAt: string;
      status: WatchlistScanRun["status"] | "stale";
      scanRunId: string;
    },
  ): Promise<void> {
    await (await adapter()).executeWrite(
      `UPDATE watchlist_entries SET
         last_scanned_at = $1,
         latest_scan_run_id = $2,
         latest_classification = $3,
         latest_score = $4,
         latest_status = $5
       WHERE id = $6`,
      [update.scannedAt, update.scanRunId, update.classification ?? null, update.score, update.status, id],
    );
  },

  async getStorageCounts(memoryFallback: StorageCounts): Promise<StorageCounts> {
    const count = async (table: string) => {
      const rows = await (await adapter()).queryRows(`SELECT COUNT(*)::int AS count FROM ${table}`);
      return toNumber(rows[0]?.count);
    };

    return {
      agentRuns: await count("agent_runs"),
      recommendations: await count("recommendations"),
      transactions: await count("transactions"),
      approvals: memoryFallback.approvals,
      userRules: memoryFallback.userRules,
      x402PaymentReceipts: memoryFallback.x402PaymentReceipts,
      alertRules: await count("alert_rules"),
      alertObservations: await count("alert_observations"),
      alerts: await count("alerts"),
      alertDeliveries: await count("alert_deliveries"),
      notificationPreferences: await count("notification_preferences"),
    };
  },
};
