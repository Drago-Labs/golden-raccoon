/**
 * Evidence bundle canonicalisation and digest for Risk Registry publications.
 *
 * This module is the single implementation used by both sides of the flow:
 * the publish path computes the digest that goes on chain, and the
 * verification page recomputes it in the browser from a supplied bundle.
 * It is pure (no network, no storage) and runs in Node and in browsers.
 *
 * Specification: docs/features/registry-evidence.md
 *
 *   digest = SHA-256( UTF-8( canonicalJson(bundle) ) )
 *
 * `canonicalJson` follows RFC 8785 (JSON Canonicalization Scheme): object
 * members sorted by UTF-16 code units, no insignificant whitespace, ECMAScript
 * number and string serialisation.
 */

export const EVIDENCE_BUNDLE_SCHEMA = "golden-raccoon.evidence-bundle.v1";

/** Upper bound for a canonical bundle, in UTF-8 bytes. */
export const MAX_EVIDENCE_BUNDLE_BYTES = 262_144;

const MAX_DEPTH = 64;
const HEX_64 = /^[0-9a-f]{64}$/;
const ZERO_DIGEST = "0".repeat(64);

/**
 * Report fields that describe what a result was derived from. Present fields
 * are copied into the bundle unchanged; absent ones are left out.
 */
export const EVIDENCE_REPORT_FIELDS = [
  "sources",
  "missingData",
  "agentCards",
  "analysisChecks",
  "riskBreakdown",
  "dataQuality",
] as const;

export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

export type EvidenceBundle = {
  schema: typeof EVIDENCE_BUNDLE_SCHEMA;
  /** Stellar network id the publication targets, e.g. `stellar-testnet`. */
  network: string;
  /** Asset key the publication is about, e.g. `CODE:ISSUER`. */
  assetKey: string;
  /** Evidence URI stored with the record (may be empty). */
  evidenceUri: string;
  /** Hex SHA-256 report hash published in the same record. */
  reportHash: string;
  /** Evidence sections copied from the report. */
  evidence: { [key: string]: JsonValue };
};

export type EvidenceBundleErrorCode =
  | "invalid_json"
  | "unsupported_value"
  | "too_deep"
  | "too_large"
  | "invalid_schema"
  | "invalid_field";

export class EvidenceBundleError extends Error {
  readonly code: EvidenceBundleErrorCode;

  constructor(code: EvidenceBundleErrorCode, message: string) {
    super(message);
    this.name = "EvidenceBundleError";
    this.code = code;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function hasLoneSurrogate(value: string) {
  for (let index = 0; index < value.length; index += 1) {
    const unit = value.charCodeAt(index);
    if (unit >= 0xd800 && unit <= 0xdbff) {
      const next = value.charCodeAt(index + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return true;
      index += 1;
    } else if (unit >= 0xdc00 && unit <= 0xdfff) {
      return true;
    }
  }
  return false;
}

function canonicalString(value: string, path: string) {
  if (hasLoneSurrogate(value)) {
    throw new EvidenceBundleError("unsupported_value", `${path} contains an unpaired surrogate and cannot be encoded as UTF-8.`);
  }
  return JSON.stringify(value);
}

function canonicalize(value: unknown, path: string, depth: number): string {
  if (depth > MAX_DEPTH) {
    throw new EvidenceBundleError("too_deep", `Evidence bundle is nested deeper than ${MAX_DEPTH} levels at ${path}.`);
  }
  if (value === null) return "null";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "string") return canonicalString(value, path);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new EvidenceBundleError("unsupported_value", `${path} is not a finite number.`);
    }
    // ECMAScript Number-to-String, as required by RFC 8785 (-0 becomes 0).
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    const items: string[] = [];
    for (let index = 0; index < value.length; index += 1) {
      items.push(canonicalize(value[index], `${path}[${index}]`, depth + 1));
    }
    return `[${items.join(",")}]`;
  }
  if (isPlainObject(value)) {
    // Default sort compares UTF-16 code units, which is the RFC 8785 ordering.
    const members = Object.keys(value)
      .filter((key) => value[key] !== undefined)
      .sort()
      .map((key) => `${canonicalString(key, `${path} key`)}:${canonicalize(value[key], `${path}.${key}`, depth + 1)}`);
    return `{${members.join(",")}}`;
  }
  throw new EvidenceBundleError("unsupported_value", `${path} is not a JSON value (${typeof value}).`);
}

/**
 * Serialise a JSON value to its canonical form.
 *
 * Object members whose value is `undefined` are omitted (as `JSON.stringify`
 * does). Anything else that JSON cannot represent exactly is rejected instead
 * of being coerced: non-finite numbers, `undefined` array items, bigint,
 * functions, symbols, class instances such as `Date`, and unpaired surrogates.
 */
export function canonicalizeEvidenceJson(value: unknown): string {
  return canonicalize(value, "$", 0);
}

export function bytesToHex(bytes: Uint8Array): string {
  let hex = "";
  for (const byte of bytes) hex += byte.toString(16).padStart(2, "0");
  return hex;
}

export function hexToBytes(hex: string): Uint8Array {
  const normalized = normalizeDigestHex(hex);
  if (!normalized) throw new EvidenceBundleError("invalid_field", "Expected a 64-character hexadecimal SHA-256 digest.");
  const bytes = new Uint8Array(32);
  for (let index = 0; index < 32; index += 1) bytes[index] = Number.parseInt(normalized.slice(index * 2, index * 2 + 2), 16);
  return bytes;
}

/**
 * Normalise a digest to 64 lowercase hex characters. Accepts hex text (with an
 * optional `0x` prefix) or 32 raw bytes; returns `null` for anything else.
 */
export function normalizeDigestHex(value: unknown): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim().toLowerCase().replace(/^0x/, "");
    return HEX_64.test(trimmed) ? trimmed : null;
  }
  // Tag check rather than `instanceof`, so byte arrays created in another realm are accepted too.
  if (ArrayBuffer.isView(value) && Object.prototype.toString.call(value) === "[object Uint8Array]") {
    return value.byteLength === 32 ? bytesToHex(new Uint8Array(value.buffer, value.byteOffset, value.byteLength)) : null;
  }
  return null;
}

/** SHA-256 over raw bytes using Web Crypto (browsers and Node 20+). */
export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error("SHA-256 is unavailable: this environment has no Web Crypto implementation.");
  // Copy into a fresh buffer so views over larger or foreign-realm buffers hash only their own bytes.
  const input = new Uint8Array(bytes.byteLength);
  input.set(bytes);
  return bytesToHex(new Uint8Array(await subtle.digest("SHA-256", input.buffer)));
}

function requireString(record: Record<string, unknown>, field: string, maxLength: number, allowEmpty = false): string {
  const value = record[field];
  if (typeof value !== "string" || (!allowEmpty && value.length === 0) || value.length > maxLength) {
    throw new EvidenceBundleError("invalid_field", `Evidence bundle field "${field}" is missing or invalid.`);
  }
  return value;
}

/**
 * Check that a parsed JSON value is a v1 evidence bundle. Unknown top-level
 * members are rejected so that the bytes being hashed are fully described by
 * the schema.
 */
export function assertEvidenceBundle(value: unknown): EvidenceBundle {
  if (!isPlainObject(value)) {
    throw new EvidenceBundleError("invalid_schema", "Evidence bundle must be a JSON object.");
  }
  if (value.schema !== EVIDENCE_BUNDLE_SCHEMA) {
    throw new EvidenceBundleError("invalid_schema", `Evidence bundle schema must be "${EVIDENCE_BUNDLE_SCHEMA}".`);
  }
  const allowed = new Set(["schema", "network", "assetKey", "evidenceUri", "reportHash", "evidence"]);
  const unknown = Object.keys(value).filter((key) => !allowed.has(key));
  if (unknown.length > 0) {
    throw new EvidenceBundleError("invalid_schema", `Evidence bundle has unknown field(s): ${unknown.sort().join(", ")}.`);
  }
  const network = requireString(value, "network", 64);
  const assetKey = requireString(value, "assetKey", 180);
  const evidenceUri = requireString(value, "evidenceUri", 512, true);
  const reportHash = normalizeDigestHex(value.reportHash);
  if (!reportHash || reportHash !== value.reportHash) {
    throw new EvidenceBundleError("invalid_field", 'Evidence bundle field "reportHash" must be 64 lowercase hexadecimal characters.');
  }
  if (!isPlainObject(value.evidence)) {
    throw new EvidenceBundleError("invalid_field", 'Evidence bundle field "evidence" must be a JSON object.');
  }
  return {
    schema: EVIDENCE_BUNDLE_SCHEMA,
    network,
    assetKey,
    evidenceUri,
    reportHash,
    evidence: value.evidence as EvidenceBundle["evidence"],
  };
}

/**
 * Build the evidence bundle for a publication from the data the publish flow
 * holds: the publication target, the report hash, and the evidence sections of
 * the report the score was derived from.
 */
export function buildEvidenceBundle(input: {
  network: string;
  assetKey: string;
  evidenceUri: string;
  reportHash: string;
  report: unknown;
}): EvidenceBundle {
  const evidence: Record<string, unknown> = {};
  if (isPlainObject(input.report)) {
    for (const field of EVIDENCE_REPORT_FIELDS) {
      const section = input.report[field];
      if (section !== undefined && section !== null) evidence[field] = section;
    }
  }
  // Round-trip through the canonical form so the bundle holds plain JSON only.
  const bundle = JSON.parse(
    canonicalizeEvidenceJson({
      schema: EVIDENCE_BUNDLE_SCHEMA,
      network: input.network,
      assetKey: input.assetKey,
      evidenceUri: input.evidenceUri,
      reportHash: input.reportHash,
      evidence,
    }),
  ) as unknown;
  return assertEvidenceBundle(bundle);
}

/** Parse bundle text (canonical or pretty-printed) and validate its shape. */
export function parseEvidenceBundle(text: string): EvidenceBundle {
  if (new TextEncoder().encode(text).byteLength > MAX_EVIDENCE_BUNDLE_BYTES * 2) {
    throw new EvidenceBundleError("too_large", "Evidence bundle is too large to verify.");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new EvidenceBundleError("invalid_json", "Evidence bundle is not valid JSON.");
  }
  return assertEvidenceBundle(parsed);
}

export type EvidenceDigest = {
  /** Canonical serialisation; its UTF-8 bytes are exactly what is hashed. */
  canonicalJson: string;
  /** Lowercase hex SHA-256 of the canonical bytes. */
  digest: string;
  byteLength: number;
};

/** Canonicalise a bundle and compute its SHA-256 evidence digest. */
export async function digestEvidenceBundle(bundle: unknown): Promise<EvidenceDigest> {
  const canonicalJson = canonicalizeEvidenceJson(assertEvidenceBundle(bundle));
  const bytes = new TextEncoder().encode(canonicalJson);
  if (bytes.byteLength > MAX_EVIDENCE_BUNDLE_BYTES) {
    throw new EvidenceBundleError("too_large", `Evidence bundle exceeds ${MAX_EVIDENCE_BUNDLE_BYTES} bytes.`);
  }
  return { canonicalJson, digest: await sha256Hex(bytes), byteLength: bytes.byteLength };
}

export type EvidenceVerification =
  | { status: "match"; computedDigest: string; onchainDigest: string; canonicalBytes: number }
  | { status: "mismatch"; computedDigest: string; onchainDigest: string; canonicalBytes: number }
  /** The bundle is well formed but names another network or asset than the record being checked. */
  | { status: "different_subject"; computedDigest: string; bundleNetwork: string; bundleAssetKey: string }
  /** The registry holds no evidence digest for the current record version (legacy publication). */
  | { status: "no_onchain_digest"; computedDigest: string }
  | { status: "invalid_bundle"; code: EvidenceBundleErrorCode; reason: string };

/**
 * Recompute the digest of a supplied bundle and compare it with the digest
 * read from the registry. Never reports a match unless both digests are valid,
 * non-zero and identical.
 */
export async function verifyEvidenceBundle(input: {
  bundleText: string;
  onchainDigest: string | null | undefined;
  expected?: { network: string; assetKey: string };
}): Promise<EvidenceVerification> {
  let bundle: EvidenceBundle;
  let computed: EvidenceDigest;
  try {
    bundle = parseEvidenceBundle(input.bundleText);
    computed = await digestEvidenceBundle(bundle);
  } catch (error) {
    if (error instanceof EvidenceBundleError) {
      return { status: "invalid_bundle", code: error.code, reason: error.message };
    }
    throw error;
  }

  if (input.expected && (bundle.network !== input.expected.network || bundle.assetKey !== input.expected.assetKey)) {
    return {
      status: "different_subject",
      computedDigest: computed.digest,
      bundleNetwork: bundle.network,
      bundleAssetKey: bundle.assetKey,
    };
  }

  const onchainDigest = normalizeDigestHex(input.onchainDigest);
  if (!onchainDigest || onchainDigest === ZERO_DIGEST) {
    return { status: "no_onchain_digest", computedDigest: computed.digest };
  }

  return {
    status: onchainDigest === computed.digest ? "match" : "mismatch",
    computedDigest: computed.digest,
    onchainDigest,
    canonicalBytes: computed.byteLength,
  };
}
