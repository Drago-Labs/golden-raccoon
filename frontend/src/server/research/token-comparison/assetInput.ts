/**
 * Request validation for the two asset inputs.
 *
 * Each side takes the same identifier forms the risk report accepts — this
 * module does not invent a second grammar. It only adds what a pair needs: the
 * two inputs must not be the same asset, and a side has to be recognisable as a
 * classic Stellar asset before a workbench is allowed to run for it.
 *
 * Everything here is syntactic. No provider is called, so the request can be
 * rejected, and the window fixed, before either side is fetched.
 */
import { StrKey } from "@stellar/stellar-sdk";
import { getChainFamily } from "@/lib/chainIdentity";
import { getDefaultStellarNetwork, normalizeStellarNetworkId, type StellarNetworkId } from "@/lib/stellar/config";
import { canonicalClassicAssetKey } from "@/server/stellar/assetIdentity";
import { TokenComparisonError } from "./errors";
import {
  WORKBENCH_IDS,
  tokenComparisonRequestSchema,
  type AssetInput,
  type TokenComparisonRequest,
  type WorkbenchId,
} from "./schema";

const EVM_ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const ASSET_CODE = /^[a-zA-Z0-9]{1,12}$/;

/** A classic issued asset on one Stellar network: the only form the workbenches accept. */
export type ClassicAssetRef = {
  code: string;
  issuer: string;
  network: StellarNetworkId;
};

function stellarNetworkFor(input: AssetInput): StellarNetworkId | null {
  const explicit = normalizeStellarNetworkId(input.chain);

  if (explicit) return explicit;
  // A chain that names an EVM network means the input is not a Stellar asset.
  if (input.chain && getChainFamily(input.chain) === "evm") return null;
  if (EVM_ADDRESS.test(input.query.trim())) return null;

  return getDefaultStellarNetwork().id;
}

/**
 * Reads the `CODE:ISSUER` form exactly as the risk report's own parser does —
 * same code pattern, same upper-casing — without deriving the asset's contract
 * id, which a syntactic check has no use for.
 */
function parseClassic(input: AssetInput): ClassicAssetRef | null {
  const network = stellarNetworkFor(input);

  if (!network) return null;

  const trimmed = input.query.trim();
  const separator = trimmed.indexOf(":");

  if (separator <= 0) return null;

  const code = trimmed.slice(0, separator).toUpperCase();
  const issuer = trimmed.slice(separator + 1).toUpperCase();

  if (!ASSET_CODE.test(code) || !StrKey.isValidEd25519PublicKey(issuer)) return null;

  return { code, issuer, network };
}

/**
 * Returns the classic asset a side names, or null when the side is anything
 * else (native XLM, a Soroban contract, an issuer account, an explorer URL, an
 * EVM token).
 *
 * The asset code is upper-cased because the risk report upper-cases it: both
 * reads of one side must describe the same asset.
 */
export function classicAssetFor(input: AssetInput): ClassicAssetRef | null {
  return parseClassic(input);
}

/**
 * A key that is equal for two inputs that certainly name the same asset.
 * Inputs that only resolve to the same asset after a provider lookup are
 * caught later, on the resolved identity.
 */
export function inputIdentityKey(input: AssetInput): string {
  const query = input.query.trim();
  const chain = (input.chain ?? "").trim().toLowerCase();
  const classic = parseClassic(input);

  if (classic) return `stellar|${classic.network}|${canonicalClassicAssetKey(classic.code, classic.issuer)}`;
  if (EVM_ADDRESS.test(query)) return `evm|${chain}|${query.toLowerCase()}`;

  const network = stellarNetworkFor(input);

  if (network && ["xlm", "native", "stellar:xlm"].includes(query.toLowerCase())) return `stellar|${network}|native`;

  if (network && (StrKey.isValidContract(query.toUpperCase()) || StrKey.isValidEd25519PublicKey(query.toUpperCase()))) {
    return `stellar|${network}|${query.toUpperCase()}`;
  }

  return `raw|${chain}|${query}`;
}

function isWorkbenchId(value: string): value is WorkbenchId {
  return (WORKBENCH_IDS as readonly string[]).includes(value);
}

export function parseComparisonRequest(input: unknown): TokenComparisonRequest {
  const parsed = tokenComparisonRequestSchema.safeParse(input);

  if (!parsed.success) {
    throw new TokenComparisonError(
      "invalid_request",
      parsed.error.issues[0]?.message ?? "The comparison request could not be read.",
      flattenIssues(parsed.error.issues),
    );
  }

  const unknown = parsed.data.workbenches.filter((id) => !isWorkbenchId(id));

  if (unknown.length > 0) {
    throw new TokenComparisonError(
      "unsupported_workbench",
      `These workbenches cannot be run in a comparison: ${unknown.join(", ")}. Selectable: ${WORKBENCH_IDS.join(", ")}.`,
    );
  }

  if (inputIdentityKey(parsed.data.left) === inputIdentityKey(parsed.data.right)) {
    throw new TokenComparisonError("identical_inputs", "Choose two different assets. Both inputs name the same asset.");
  }

  // Deduplicate and put the selection in registry order so the same request
  // always runs, and reports, its workbenches in the same order.
  const workbenches = WORKBENCH_IDS.filter((id) => parsed.data.workbenches.includes(id));

  return { ...parsed.data, workbenches };
}

function flattenIssues(issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>) {
  return issues.map((issue) => ({ path: issue.path.map(String).join("."), message: issue.message }));
}
