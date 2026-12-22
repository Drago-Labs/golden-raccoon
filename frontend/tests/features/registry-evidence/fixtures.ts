import { readFileSync } from "node:fs";
import path from "node:path";
import type { RegistryEvidenceReader, RegistryEvidenceSnapshot } from "@/server/research/registry-evidence";

/**
 * Shared test vector. The Soroban contract tests assert the same files
 * (`soroban/contracts/risk-registry/src/test.rs`), so the TypeScript and Rust
 * sides are checked against identical bytes.
 */
const VECTOR_DIR = path.resolve(__dirname, "../../../../soroban/contracts/risk-registry/test_vectors");

export const VECTOR_SHA256 = "1170dfecbbbb098cac11515561a4b1b779c8c2d44ae6cada5f4ca0e3666423ca";

export function readVector(name: "input.json" | "canonical.json" | "sha256") {
  return readFileSync(path.join(VECTOR_DIR, `evidence-bundle-v1.${name}`), "utf8");
}

export const ASSET_KEY = "USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";
export const PUBLISHER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";
export const REPORT_HASH = "5f2b1c0d9e8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2e1f0a9b8c7d6e5f4a3b2c";

export function hexBytes(hex: string) {
  return Uint8Array.from(hex.match(/.{2}/g) ?? [], (pair) => Number.parseInt(pair, 16));
}

/** Registry values shaped as `scValToNative` returns them. */
export function snapshot(overrides: Partial<RegistryEvidenceSnapshot> = {}): RegistryEvidenceSnapshot {
  return {
    contractId: "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
    assetId: "ab".repeat(32),
    registryVersion: 2,
    record: {
      asset_label: "USDC",
      score: 18,
      confidence_bps: 5000,
      verdict: "low",
      report_hash: hexBytes(REPORT_HASH),
      evidence_uri: "ipfs://evidence",
      publisher: PUBLISHER,
      version: 3,
      updated_at: BigInt(1_700_000_000),
      ledger: 1234,
    },
    evidence: {
      evidence_digest: hexBytes(VECTOR_SHA256),
      report_hash: hexBytes(REPORT_HASH),
      publisher: PUBLISHER,
      version: 3,
      ledger: 1234,
    },
    ...overrides,
  };
}

export function readerOf(value: RegistryEvidenceSnapshot | Error): RegistryEvidenceReader {
  return {
    async read() {
      if (value instanceof Error) throw value;
      return value;
    },
  };
}
