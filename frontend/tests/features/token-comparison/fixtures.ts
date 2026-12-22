/**
 * Recorded fixtures for token comparison.
 *
 * The scans are recorded risk reports, the holder and issuance data are
 * recorded Horizon-shaped reads, and the workbench adapters built here call the
 * real `stellar-holders` and `issuance-ledger` services over them. Nothing in
 * this file touches a network, a wallet, or a paid provider.
 */
import type { RawIssuerOperation } from "@/server/research/issuance-ledger/classification";
import { decimalToStroops } from "@/server/research/issuance-ledger/decimalMath";
import type { IssuanceDeps } from "@/server/research/issuance-ledger/service";
import type { HolderDistributionReader, SupplySnapshot } from "@/server/research/stellar-holders/schema";
import type { ComparisonWindow, AssetInput, ComparisonSource, TokenComparisonReport } from "@/server/research/token-comparison/schema";
import { compareTokens, type TokenComparisonDeps } from "@/server/research/token-comparison/service";
import { createIssuanceLedgerWorkbench, createStellarHoldersWorkbench } from "@/server/research/token-comparison/workbenches";
import type { LedgerAnchor } from "@/server/research/token-comparison/window";
import type { RiskSnapshotRecord } from "@/server/snapshots/schema";
import type { IStorageAdapter } from "@/server/storage/adapters/types";
import type { TokenScanResult } from "@/server/types";
import holdersData from "./data/holders.json";
import issuanceData from "./data/issuance.json";
import scanAqua from "./data/scan-aqua.json";
import scanEvm from "./data/scan-evm.json";
import scanUsdc from "./data/scan-usdc.json";

export const ISSUER_USDC = "GAVH4D4VH6UJHT4XERRWWSGALJPQ7QIPTIKML4P54HVYA2WO6T4HGMMU";
export const ISSUER_AQUA = "GAYNR3E3QZWCFIRFYLPTQADUX4CRS7M4ZOI3JPJEARUEEJGL23QIWOWE";
export const USDC = `USDC:${ISSUER_USDC}`;
export const AQUA = `AQUA:${ISSUER_AQUA}`;
export const EVM_TOKEN = "0x1111111111111111111111111111111111111111";

export const USDC_INPUT: AssetInput = { query: USDC, chain: "stellar-testnet" };
export const AQUA_INPUT: AssetInput = { query: AQUA, chain: "stellar-testnet" };
export const EVM_INPUT: AssetInput = { query: EVM_TOKEN, chain: "base" };

/** The instant the window is fixed in every fixture-backed run. */
export const AS_OF = "2026-12-01T12:00:00.000Z";
/** The instant both sides have finished. */
export const FINISHED_AT = "2026-12-01T12:00:20.000Z";
export const LEDGER_ANCHOR: LedgerAnchor = { network: "stellar-testnet", sequence: 1_000_000, closedAt: "2026-12-01T11:59:57Z" };

const SCANS: Record<string, TokenScanResult> = {
  [USDC]: scanUsdc as unknown as TokenScanResult,
  [AQUA]: scanAqua as unknown as TokenScanResult,
  [EVM_TOKEN]: scanEvm as unknown as TokenScanResult,
};

export function recordedScan(query: string): TokenScanResult {
  const scan = SCANS[query];

  if (!scan) throw new Error(`No recorded scan for ${query}.`);

  return structuredClone(scan);
}

/** The recorded scan, with every timestamp moved by `seconds`. */
export function shiftedScan(query: string, seconds: number): TokenScanResult {
  const scan = recordedScan(query);
  const shift = (value: string) => new Date(Date.parse(value) + seconds * 1_000).toISOString();

  scan.scannedAt = shift(scan.scannedAt);

  if (scan.riskReport) {
    scan.riskReport.createdAt = shift(scan.riskReport.createdAt);
    scan.riskReport.sources = scan.riskReport.sources.map((source) => ({
      ...source,
      checkedAt: source.checkedAt ? shift(source.checkedAt) : undefined,
    }));
  }

  return scan;
}

type HolderFixture = {
  ledger: number;
  ledgerClosedAt: string | null;
  failure: string | null;
  supply: Omit<SupplySnapshot, "ledger" | "ledgerClosedAt">;
  records: { accountId: string; balance: string }[];
  poolsTruncated: boolean;
};

export type HolderOverrides = Partial<Record<string, Partial<HolderFixture>>>;

export function holderReader(overrides: HolderOverrides = {}): HolderDistributionReader {
  const assets = holdersData.assets as Record<string, HolderFixture>;

  function pick(canonical: string): HolderFixture {
    const fixture = assets[canonical];

    if (!fixture) throw new Error(`No recorded holders for ${canonical}.`);

    return { ...fixture, ...overrides[canonical] };
  }

  return {
    async readSupply(asset) {
      const fixture = pick(asset.canonical);

      if (fixture.failure) throw new Error(fixture.failure);

      return { ledger: fixture.ledger, ledgerClosedAt: fixture.ledgerClosedAt, ...fixture.supply };
    },
    async readTrustlinePage(asset, cursor) {
      return cursor === null ? { records: pick(asset.canonical).records, nextCursor: null } : { records: [], nextCursor: null };
    },
    async readLiquidityPools(asset) {
      return { records: [], truncated: pick(asset.canonical).poolsTruncated };
    },
    async readClaimableBalances() {
      return { records: [], truncated: false };
    },
    async readDistributionAccounts() {
      return { accounts: [], tomlRead: true };
    },
  };
}

type IssuanceFixture = { truncated: boolean; networkSupply: string; operations: RawIssuerOperation[] };

export type IssuanceCall = { asset: string; fromLedger: number; toLedger: number };

export function issuanceDeps(
  options: { truncated?: string[]; unavailable?: string[]; calls?: IssuanceCall[] } = {},
): IssuanceDeps {
  const assets = issuanceData.assets as Record<string, IssuanceFixture>;

  return {
    readHistory: async (_network, assetCode, issuer, fromLedger, toLedger) => {
      const key = `${assetCode}:${issuer}`;
      const fixture = assets[key];

      options.calls?.push({ asset: key, fromLedger, toLedger });

      if (!fixture) return { status: "missing" };
      if (options.unavailable?.includes(key)) return { status: "unavailable", reason: "Horizon timed out." };

      const networkSupply = decimalToStroops(fixture.networkSupply);

      return {
        status: "ok",
        value: {
          operations: fixture.operations,
          openingStroops: BigInt(0),
          checkpoints: [{ ledger: toLedger, networkStroops: networkSupply }],
          networkSupplyStroops: networkSupply,
          truncated: options.truncated?.includes(key) ?? fixture.truncated,
          oldestLedger: fixture.operations.length > 0 ? Math.min(...fixture.operations.map((op) => op.ledger)) : null,
        },
      };
    },
  };
}

export type FixtureOptions = {
  /** Replaces the recorded scan for a query. Throwing simulates a provider failure. */
  scans?: Record<string, () => TokenScanResult | Promise<TokenScanResult>>;
  holders?: HolderOverrides;
  issuance?: Parameters<typeof issuanceDeps>[0];
  ledger?: () => Promise<LedgerAnchor>;
  /** Every window a read was handed, in call order. */
  windows?: Array<{ reader: string; window: ComparisonWindow }>;
  readTimeoutMs?: number;
};

/** Service dependencies backed entirely by the recorded fixtures. */
export function fixtureDeps(options: FixtureOptions = {}): TokenComparisonDeps {
  const instants = [AS_OF, FINISHED_AT];
  const holders = createStellarHoldersWorkbench(holderReader(options.holders));
  const issuance = createIssuanceLedgerWorkbench(issuanceDeps(options.issuance));

  return {
    now: () => new Date(instants.shift() ?? FINISHED_AT),
    runRiskReport: async (input, window) => {
      options.windows?.push({ reader: `risk_report:${input.query}`, window });

      const override = options.scans?.[input.query];

      return override ? override() : recordedScan(input.query);
    },
    readLatestLedger: options.ledger ?? (async () => LEDGER_ANCHOR),
    workbenches: {
      "stellar-holders": {
        ...holders,
        read: (asset, window) => {
          options.windows?.push({ reader: `stellar-holders:${asset.code}`, window });
          return holders.read(asset, window);
        },
      },
      "issuance-ledger": {
        ...issuance,
        read: (asset, window) => {
          options.windows?.push({ reader: `issuance-ledger:${asset.code}`, window });
          return issuance.read(asset, window);
        },
      },
    },
    readTimeoutMs: options.readTimeoutMs,
  };
}

export const FULL_REQUEST = {
  left: USDC_INPUT,
  right: AQUA_INPUT,
  workbenches: ["stellar-holders", "issuance-ledger"],
};

export function runFixtureComparison(options: FixtureOptions = {}, request: unknown = FULL_REQUEST): Promise<TokenComparisonReport> {
  return compareTokens(request, fixtureDeps(options));
}

export function sourceOf(report: TokenComparisonReport): ComparisonSource {
  return structuredClone({
    window: report.window,
    selectedWorkbenches: report.selectedWorkbenches,
    sides: report.sides,
    generatedAt: report.generatedAt,
  });
}

export function rowOf(report: TokenComparisonReport, key: string) {
  const row = report.rows.find((entry) => entry.key === key);

  if (!row) throw new Error(`No row ${key}. Rows: ${report.rows.map((entry) => entry.key).join(", ")}`);

  return row;
}

/** A storage adapter that implements only the three snapshot methods. */
export function snapshotAdapter(records: RiskSnapshotRecord[] = []): IStorageAdapter & { records: RiskSnapshotRecord[] } {
  const adapter = {
    records,
    async getRiskSnapshot(id: string) {
      const record = records.find((item) => item.id === id);

      return record ? structuredClone(record) : null;
    },
    async createRiskSnapshot(record: RiskSnapshotRecord) {
      records.push(structuredClone(record));

      return structuredClone(record);
    },
    async revokeRiskSnapshot(id: string, revokedAt: string) {
      const record = records.find((item) => item.id === id);

      if (!record) return null;
      record.revokedAt ??= revokedAt;

      return structuredClone(record);
    },
  };

  return adapter as unknown as IStorageAdapter & { records: RiskSnapshotRecord[] };
}
