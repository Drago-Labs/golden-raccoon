/**
 * Turns one side's risk report into evidence items.
 *
 * The scan result is first passed through the saved-report redaction, so the
 * comparison is built from exactly the public document a risk snapshot would
 * store: no wallet, strategy, plan or provider-secret field can enter a
 * comparison, and the asset identity is the one snapshots already use.
 *
 * The risk score is taken as reported. Nothing here re-scores an asset.
 */
import { canonicalAssetIdentity } from "@/server/snapshots/canonical";
import { RiskSnapshotInputError, redactRiskReportSnapshot } from "@/server/snapshots/redaction";
import type { RiskSnapshotDocument } from "@/server/snapshots/schema";
import type { TokenScanResult } from "@/server/types";
import { TOKEN_COMPARISON_LIMITS } from "./limits";
import type { ComparedAsset, EvidenceItem, EvidenceValue, GroupOutcome } from "./schema";

export type RiskSideEvidence = {
  outcome: GroupOutcome;
  asset: ComparedAsset | null;
  topReasons: string[];
};

const DAY_MS = 24 * 60 * 60 * 1_000;

/** Public market fields of the scan, in the order they are shown. */
const MARKET_FIELDS = [
  { field: "liquidityUsd", key: "market.liquidity_usd", label: "DEX liquidity", unit: "USD" },
  { field: "volume24hUsd", key: "market.volume_24h_usd", label: "24h volume", unit: "USD" },
  { field: "marketCapUsd", key: "market.market_cap_usd", label: "Market cap", unit: "USD" },
  { field: "fdvUsd", key: "market.fdv_usd", label: "Fully diluted valuation", unit: "USD" },
  { field: "priceChange24hPercent", key: "market.price_change_24h", label: "24h price change", unit: "%" },
] as const;

function unavailable(code: string, detail: string): RiskSideEvidence {
  return { outcome: { group: "risk_report", status: "unavailable", code, detail, items: [] }, asset: null, topReasons: [] };
}

function item(key: string, label: string, value: EvidenceValue, unit: string | null, observedAt: string): EvidenceItem {
  return { key, label, value, unit, basis: "instant", observedAt, ledgerRange: null, coverageGap: null };
}

export function describeComparedAsset(asset: RiskSnapshotDocument["asset"]): ComparedAsset {
  return {
    chainFamily: asset.chainFamily,
    network: asset.network,
    symbol: asset.symbol,
    name: asset.name ?? null,
    identityKind: asset.identity.kind,
    canonicalId: asset.identity.canonicalId,
    identityKey: `${asset.chainFamily}|${asset.network}|${canonicalAssetIdentity(asset)}`,
  };
}

export function riskEvidenceFromScan(scan: TokenScanResult): RiskSideEvidence {
  if (scan.normalizedInput?.source === "unresolved" || scan.riskReport?.input.source === "unresolved") {
    return unavailable("unresolved_asset", "The risk report could not resolve this input to an asset, so no evidence was read for it.");
  }

  let document: RiskSnapshotDocument;

  try {
    const generated = Date.parse(scan.riskReport?.createdAt ?? scan.scannedAt);

    document = redactRiskReportSnapshot(scan, {
      // The redaction requires an expiry; it is not part of the comparison.
      expiresAt: new Date((Number.isFinite(generated) ? generated : Date.now()) + DAY_MS).toISOString(),
    });
  } catch (error) {
    if (error instanceof RiskSnapshotInputError) return unavailable("unreadable_report", error.message);

    return unavailable("unreadable_report", "The risk report for this input did not pass public-document validation.");
  }

  const generatedAt = document.freshness.generatedAt;
  const connected = document.evidence.filter((source) => source.status === "connected").length;
  const items: EvidenceItem[] = [
    item("risk.buy_risk", "Buy risk", { type: "number", value: document.scores.buyRisk }, "points (0–100)", generatedAt),
    item("risk.confidence", "Confidence", { type: "number", value: document.scores.confidence }, "ratio (0–1)", generatedAt),
    item("risk.verdict", "Verdict", { type: "text", value: document.verdict }, null, generatedAt),
    item("risk.sources_connected", "Connected evidence sources", { type: "number", value: connected }, "sources", generatedAt),
  ];

  for (const market of MARKET_FIELDS) {
    const value = scan.market?.[market.field];

    if (typeof value === "number" && Number.isFinite(value)) {
      items.push(item(market.key, market.label, { type: "number", value }, market.unit, generatedAt));
    }
  }

  const seen = new Set<string>();

  for (const source of document.evidence) {
    const key = `risk.source.${source.label}`;

    if (seen.has(key)) continue;
    seen.add(key);
    // A source that stamps its own check time is placed in the window by that
    // time, not by the report's: a cached answer can be older than the report.
    items.push(item(key, `Source: ${source.label}`, { type: "text", value: source.status }, null, source.checkedAt ?? generatedAt));
  }

  for (const marker of document.missingData) {
    const key = `risk.missing.${marker.field}`;

    if (seen.has(key)) continue;
    seen.add(key);
    items.push(item(key, `Missing data: ${marker.field}`, { type: "text", value: `${marker.impact} impact` }, null, generatedAt));
  }

  return {
    outcome: {
      group: "risk_report",
      status: "ok",
      code: null,
      detail: null,
      items: items.slice(0, TOKEN_COMPARISON_LIMITS.maxItemsPerGroup),
    },
    asset: describeComparedAsset(document.asset),
    topReasons: document.topReasons.slice(0, TOKEN_COMPARISON_LIMITS.maxTopReasons),
  };
}
