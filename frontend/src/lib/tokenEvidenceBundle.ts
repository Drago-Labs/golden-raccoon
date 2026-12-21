import type { TokenScanResult } from "@/server/types";

export const TOKEN_EVIDENCE_VERSION = 1;

export type TokenEvidenceBundle = {
  schemaVersion: typeof TOKEN_EVIDENCE_VERSION;
  exportedAt: string;
  input: { symbol: string; tokenAddress: string; chain: string };
  scan: Pick<TokenScanResult, "symbol" | "tokenAddress" | "chain" | "overallRiskScore" | "opportunityScore" | "verdict" | "summary" | "reasons" | "riskBreakdown" | "analysisChecks" | "riskReport" | "sources" | "dataQuality" | "scannedAt">;
};

export function createTokenEvidenceBundle(scan: TokenScanResult, exportedAt = new Date().toISOString()): TokenEvidenceBundle {
  const { symbol, tokenAddress, chain, overallRiskScore, opportunityScore, verdict, summary, reasons,
    riskBreakdown, analysisChecks, riskReport, sources, dataQuality, scannedAt } = scan;
  return {
    schemaVersion: TOKEN_EVIDENCE_VERSION,
    exportedAt,
    input: { symbol, tokenAddress, chain },
    scan: { symbol, tokenAddress, chain, overallRiskScore, opportunityScore, verdict, summary, reasons,
      riskBreakdown, analysisChecks, riskReport, sources, dataQuality, scannedAt },
  };
}

// Stable property order allows the same file to be verified in any browser.
export function canonicalEvidence(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalEvidence).join(",")}]`;
  return `{${Object.entries(value).filter(([, item]) => item !== undefined)
    .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
    .map(([key, item]) => `${JSON.stringify(key)}:${canonicalEvidence(item)}`).join(",")}}`;
}

export async function hashTokenEvidence(bundle: TokenEvidenceBundle): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalEvidence(bundle));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function parseTokenEvidence(value: unknown): Promise<{ bundle: TokenEvidenceBundle; hash: string }> {
  if (!value || typeof value !== "object") throw new Error("Invalid evidence file.");
  const record = value as { bundle?: TokenEvidenceBundle; hash?: string };
  const bundle = record.bundle;
  if (!bundle || bundle.schemaVersion !== TOKEN_EVIDENCE_VERSION ||
    !bundle.scan || !bundle.input || !Array.isArray(bundle.scan.sources) ||
    !Array.isArray(bundle.scan.riskBreakdown) || !Array.isArray(bundle.scan.reasons) ||
    typeof bundle.scan.summary !== "string" || typeof record.hash !== "string" ||
    !/^[0-9a-f]{64}$/.test(record.hash)) throw new Error("Unsupported or incomplete evidence file.");
  if (bundle.input.tokenAddress !== bundle.scan.tokenAddress ||
    bundle.input.chain !== bundle.scan.chain || bundle.input.symbol !== bundle.scan.symbol)
    throw new Error("Evidence input and report disagree.");
  const actual = await hashTokenEvidence(bundle);
  if (actual !== record.hash) throw new Error("Evidence hash mismatch. The file was changed.");
  return { bundle, hash: actual };
}
