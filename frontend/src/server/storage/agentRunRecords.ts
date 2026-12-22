import type {
  AgentResult,
  AgentRunRecord,
  AgentSource,
  SourceDataQuality,
} from "@/server/types";
import type { AgentRunInsert } from "@/server/storage/adapters/types";

export const CREATE_AGENT_RUN_RPC = "create_agent_run_with_children";

type JsonRow = Record<string, unknown>;

const EMPTY_DATA_QUALITY: SourceDataQuality = {
  mode: "unavailable",
  connectedSources: 0,
  unavailableSources: 0,
  mockSources: 0,
  sourceCount: 0,
  reliability: 0,
  detail: "Rebuilt from a stored agent result row.",
};

export function agentRunToRow(record: AgentRunInsert): JsonRow {
  return {
    id: record.id,
    wallet_address: record.walletAddress,
    mode: record.mode ?? null,
    target_symbol: record.targetToken?.symbol ?? null,
    target_name: record.targetToken?.name ?? null,
    target_address: record.targetToken?.tokenAddress ?? null,
    target_chain: record.targetToken?.chain ?? null,
    target_token_data: record.targetToken ?? null,
    // Keep the JSONB copy so rows written before the normalised tables
    // existed, and readers that still look at input_snapshot, stay loadable.
    input_snapshot: { ...record.inputSnapshot, resultSnapshots: record.results },
    status: record.status,
    recommendation: record.recommendation,
    decision_score: record.decisionScore,
    confidence: record.confidence,
    summary: record.summary,
    source_statuses: record.sourceStatuses ?? [],
    user_action: record.userAction ?? "pending",
    created_at: record.createdAt,
  };
}

export function agentRunChildRows(record: AgentRunInsert): {
  results: JsonRow[];
  snapshots: JsonRow[];
} {
  const results: JsonRow[] = [];
  const snapshots: JsonRow[] = [];

  record.results.forEach((result, resultIndex) => {
    const resultId = `result_${record.id}_${resultIndex}`;
    results.push({
      id: resultId,
      run_id: record.id,
      agent: result.agent,
      status: result.status,
      risk_score: result.riskScore,
      score: result.score,
      risk_level: result.riskLevel,
      verdict: result.verdict,
      summary: result.summary,
      findings: result.findings ?? [],
      sources: result.sources ?? [],
      data_quality: result.dataQuality ?? {},
      confidence: result.confidence,
      recommended_action: result.recommendedAction,
      blocking_reasons: result.blockingReasons ?? [],
      missing_data: result.missingData ?? [],
      raw_signals: result.rawSignals ?? {},
      payload: result,
      sort_index: resultIndex,
      created_at: result.createdAt,
    });

    (result.sources ?? []).forEach((source, sourceIndex) => {
      snapshots.push({
        id: `snap_${record.id}_${resultIndex}_${sourceIndex}`,
        run_id: record.id,
        result_id: resultId,
        agent: result.agent,
        label: source.label,
        url: source.url ?? null,
        status: source.status,
        checked_at: source.checkedAt ?? null,
        latency_ms: source.latencyMs ?? null,
        reliability: source.reliability ?? null,
        error: source.error ?? null,
        raw: source,
        sort_index: sourceIndex,
      });
    });
  });

  return { results, snapshots };
}

export function rebuildAgentRunRecord(
  row: JsonRow,
  resultRows: JsonRow[] = [],
  snapshotRows: JsonRow[] = [],
): AgentRunRecord {
  const normalised = [...resultRows]
    .sort(compareSortIndex)
    .map((resultRow) => resultRowToAgentResult(resultRow, snapshotRows));
  const results = normalised.length > 0 ? normalised : legacyResultsFromJsonb(row);

  return {
    id: String(row.id ?? ""),
    walletAddress: String(row.wallet_address ?? ""),
    mode: (row.mode as AgentRunRecord["mode"]) ?? undefined,
    targetToken: readTargetToken(row),
    status: row.status as AgentRunRecord["status"],
    recommendation: row.recommendation as AgentRunRecord["recommendation"],
    decisionScore: Number(row.decision_score ?? 0),
    confidence: Number(row.confidence ?? 0),
    summary: String(row.summary ?? ""),
    results,
    sourceStatuses: (row.source_statuses as AgentRunRecord["sourceStatuses"]) ?? [],
    inputSnapshot: (row.input_snapshot as Record<string, unknown>) ?? {},
    userAction: (row.user_action as AgentRunRecord["userAction"]) ?? "pending",
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function resultRowToAgentResult(row: JsonRow, snapshotRows: JsonRow[]): AgentResult {
  const payload = asRecord(row.payload);
  if (payload && typeof payload.agent === "string") {
    return payload as unknown as AgentResult;
  }

  const resultId = String(row.id ?? "");
  const sourcesFromRow = Array.isArray(row.sources) ? (row.sources as AgentSource[]) : [];
  const sources =
    sourcesFromRow.length > 0
      ? sourcesFromRow
      : snapshotRows
          .filter((snapshot) => String(snapshot.result_id ?? "") === resultId)
          .sort(compareSortIndex)
          .map(snapshotRowToSource);

  return {
    agent: row.agent as AgentResult["agent"],
    status: row.status as AgentResult["status"],
    riskScore: Number(row.risk_score ?? 0),
    score: Number(row.score ?? row.risk_score ?? 0),
    riskLevel: row.risk_level as AgentResult["riskLevel"],
    verdict: String(row.verdict ?? ""),
    summary: String(row.summary ?? ""),
    findings: Array.isArray(row.findings) ? (row.findings as AgentResult["findings"]) : [],
    sources,
    dataQuality: (asRecord(row.data_quality) as SourceDataQuality | null) ?? EMPTY_DATA_QUALITY,
    confidence: Number(row.confidence ?? 0),
    recommendedAction: row.recommended_action as AgentResult["recommendedAction"],
    blockingReasons: Array.isArray(row.blocking_reasons)
      ? (row.blocking_reasons as string[])
      : [],
    missingData: Array.isArray(row.missing_data)
      ? (row.missing_data as AgentResult["missingData"])
      : [],
    rawSignals: asRecord(row.raw_signals) ?? {},
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function snapshotRowToSource(row: JsonRow): AgentSource {
  const raw = asRecord(row.raw);
  if (raw && typeof raw.label === "string") {
    return raw as unknown as AgentSource;
  }

  return {
    label: String(row.label ?? ""),
    url: row.url ? String(row.url) : undefined,
    status: (row.status as AgentSource["status"]) ?? "unavailable",
    checkedAt: row.checked_at ? String(row.checked_at) : undefined,
    latencyMs: row.latency_ms == null ? undefined : Number(row.latency_ms),
    reliability: row.reliability == null ? undefined : Number(row.reliability),
    error: row.error ? String(row.error) : undefined,
  };
}

function legacyResultsFromJsonb(row: JsonRow): AgentResult[] {
  const snapshot = asRecord(row.input_snapshot);
  const fromSnapshot = snapshot?.resultSnapshots;
  if (Array.isArray(fromSnapshot) && fromSnapshot.length > 0) {
    return fromSnapshot as AgentResult[];
  }
  if (Array.isArray(row.results)) {
    return row.results as AgentResult[];
  }
  return [];
}

function readTargetToken(row: JsonRow): AgentRunRecord["targetToken"] | undefined {
  const stored = asRecord(row.target_token_data) ?? asRecord(row.target_token);
  if (stored) return stored as AgentRunRecord["targetToken"];
  if (row.target_symbol || row.target_name || row.target_address || row.target_chain) {
    return {
      symbol: row.target_symbol ? String(row.target_symbol) : undefined,
      name: row.target_name ? String(row.target_name) : undefined,
      tokenAddress: row.target_address ? String(row.target_address) : undefined,
      chain: row.target_chain ? String(row.target_chain) : undefined,
    };
  }
  return undefined;
}

function compareSortIndex(left: JsonRow, right: JsonRow): number {
  return Number(left.sort_index ?? 0) - Number(right.sort_index ?? 0);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}
