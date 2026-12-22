/**
 * Shared JSON-RPC request helpers for EVM research workbenches.
 *
 * Feature-local clients keep their own ports (call/logs/blockHash) and error
 * class names. The HTTP envelope, rate-limit detection, and timeout handling
 * live here so bugs fixed once stay fixed everywhere.
 */

import { toHexQuantity } from "./evmAbi";

export type EvmRpcErrorKind = "rate_limit" | "provider" | "malformed" | "reorg";

export class EvmRpcError extends Error {
  constructor(
    message: string,
    readonly kind: EvmRpcErrorKind,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = "EvmRpcError";
  }
}

/**
 * Build a named RPC error class that preserves `instanceof` and `error.name`.
 * Workbenches keep domain-specific names; the shape stays shared.
 */
export function defineEvmRpcError(name: string) {
  return class extends EvmRpcError {
    constructor(message: string, kind: EvmRpcErrorKind, retryable: boolean) {
      super(message, kind, retryable);
      this.name = name;
    }
  };
}

export type EvmRpcErrorConstructor = new (
  message: string,
  kind: EvmRpcErrorKind,
  retryable: boolean,
) => EvmRpcError;

export type JsonRpcRequester = <T>(method: string, params: unknown[]) => Promise<T>;

type RpcEnvelope<T> = { result?: T; error?: { code?: number; message?: string } };

/** POST JSON-RPC against `url`, mapping HTTP/RPC failures onto `ErrorClass`. */
export function createJsonRpcRequester(
  url: string,
  ErrorClass: EvmRpcErrorConstructor,
  timeoutMs = 12_000,
): JsonRpcRequester {
  let id = 0;

  return async function request<T>(method: string, params: unknown[]): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method, params }),
        signal: controller.signal,
        cache: "no-store",
      });
      if (response.status === 429) {
        throw new ErrorClass("Provider rate limit reached", "rate_limit", true);
      }
      if (!response.ok) {
        throw new ErrorClass(
          `Provider returned HTTP ${response.status}`,
          "provider",
          response.status >= 500,
        );
      }
      const payload = (await response.json()) as RpcEnvelope<T>;
      if (payload.error) {
        const message = payload.error.message ?? "RPC request failed";
        const limited = payload.error.code === -32005 || /limit|rate|too many/i.test(message);
        throw new ErrorClass(message, limited ? "rate_limit" : "provider", limited);
      }
      if (payload.result === undefined) {
        throw new ErrorClass("RPC response omitted result", "malformed", false);
      }
      return payload.result;
    } catch (error) {
      if (error instanceof ErrorClass) throw error;
      const message =
        error instanceof Error && error.name === "AbortError"
          ? "Provider request timed out"
          : "Provider request failed";
      throw new ErrorClass(message, "provider", true);
    } finally {
      clearTimeout(timer);
    }
  };
}

/**
 * `eth_call` that treats revert/unsupported-method as evidence (`null`),
 * while still propagating rate limits so callers can back off.
 */
export async function ethCallOrNull(
  request: JsonRpcRequester,
  to: string,
  data: string,
  block: bigint,
): Promise<string | null> {
  try {
    const result = await request<string>("eth_call", [{ to, data }, toHexQuantity(block)]);
    return result === "0x" ? null : result;
  } catch (error) {
    if (error instanceof EvmRpcError && error.kind !== "rate_limit") return null;
    throw error;
  }
}

/** Read `eth_blockNumber` as a bigint. */
export async function ethBlockNumber(request: JsonRpcRequester): Promise<bigint> {
  return BigInt(await request<string>("eth_blockNumber", []));
}

/** Read a block hash via `eth_getBlockByNumber`, or `null` when missing. */
export async function ethBlockHash(request: JsonRpcRequester, block: bigint): Promise<string | null> {
  const result = await request<{ hash?: string } | null>("eth_getBlockByNumber", [
    toHexQuantity(block),
    false,
  ]);
  return result?.hash ?? null;
}

/**
 * Feature-level typed failures that carry `kind` + `retryable` (EVM report
 * errors), distinct from `ResearchError`'s `code` + `details` shape.
 */
export class EvmFeatureError<Kind extends string = string> extends Error {
  constructor(
    message: string,
    readonly kind: Kind,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = "EvmFeatureError";
  }
}

export function defineEvmFeatureError<Kind extends string>(name: string) {
  return class extends EvmFeatureError<Kind> {
    constructor(message: string, kind: Kind, retryable: boolean) {
      super(message, kind, retryable);
      this.name = name;
    }
  };
}
