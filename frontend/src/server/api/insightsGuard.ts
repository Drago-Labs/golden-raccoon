// Shared rate limits and response cache for /api/insights/* research routes.
//
// Identical normalised inputs reuse a cached JSON body for the workbench TTL,
// so a repeated request does not call providers again. Per-IP and per-wallet
// windows reject excess traffic with Retry-After.

import { canonicalJson } from "@/server/evaluation/harness/determinism";
import { getOrLoad, serverCache } from "@/server/cache";
import { checkRateLimit } from "@/server/security/rateLimit";

export const INSIGHTS_IP_LIMIT = { namespace: "insights:ip", limit: 40, windowMs: 60_000 };
export const INSIGHTS_WALLET_LIMIT = { namespace: "insights:wallet", limit: 20, windowMs: 60_000 };

const DEFAULT_TTL_MS = 30_000;

const WORKBENCH_TTL_MS: Record<string, number> = {
  "alert-rule-lab": 10_000,
  "watchlist-collections": 0,
  "token-comparison": 0,
  "report-comparison": 15_000,
  "run-comparison": 15_000,
  "network-settings": 60_000,
  "toml-health": 60_000,
  "package-provenance": 60_000,
  "repo-continuity": 60_000,
};

const MUTATING_PATHS = new Set([
  "/api/insights/watchlist-collections",
  "/api/insights/token-comparison/snapshots",
]);

const WALLET_KEYS = new Set(["walletaddress", "wallet", "accountid", "account", "owner", "address"]);

type CachedInsightsResponse = {
  status: number;
  body: unknown;
  headers: Record<string, string>;
};

export function insightsTtlMs(workbench: string): number {
  return WORKBENCH_TTL_MS[workbench] ?? DEFAULT_TTL_MS;
}

export function isInsightsRequest(value: unknown): value is Request {
  return typeof Request !== "undefined" && value instanceof Request && new URL(value.url).pathname.startsWith("/api/insights");
}

function workbenchFromPath(pathname: string): string {
  const parts = pathname.split("/").filter(Boolean);
  return parts[2] ?? "unknown";
}

function looksLikeWallet(value: string): boolean {
  const trimmed = value.trim();
  return /^0x[a-fA-F0-9]{40}$/.test(trimmed) || /^G[A-Z2-7]{55}$/.test(trimmed);
}

function findWallet(value: unknown): string | undefined {
  if (!value || typeof value !== "object") return undefined;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findWallet(item);
      if (found) return found;
    }
    return undefined;
  }
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (typeof item === "string" && WALLET_KEYS.has(key.toLowerCase()) && looksLikeWallet(item)) {
      return item.trim();
    }
    const nested = findWallet(item);
    if (nested) return nested;
  }
  return undefined;
}

export function normaliseInsightsInput(value: unknown): unknown {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) return value.map(normaliseInsightsInput);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, item]) => item !== undefined)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, item]) => [key, normaliseInsightsInput(item)]),
    );
  }
  return value;
}

async function readNormalisedInput(request: Request): Promise<{ input: unknown; wallet?: string }> {
  const url = new URL(request.url);
  const query = Object.fromEntries([...url.searchParams.entries()].map(([key, value]) => [key, value.trim()]));
  if (request.method === "GET" || request.method === "HEAD") {
    return { input: normaliseInsightsInput(query), wallet: findWallet(query) };
  }

  const text = await request.clone().text();
  if (!text) return { input: normaliseInsightsInput(query), wallet: findWallet(query) };
  try {
    const body = JSON.parse(text) as unknown;
    const input = normaliseInsightsInput({ query, body });
    return { input, wallet: findWallet(body) ?? findWallet(query) };
  } catch {
    return { input: normaliseInsightsInput({ query, raw: text.trim() }), wallet: findWallet(query) };
  }
}

function cacheKey(workbench: string, method: string, input: unknown): string {
  return `gr:insights:${workbench}:${method}:${canonicalJson(input)}`;
}

function applyCacheHeaders(response: Response, ttlMs: number, cacheStatus: "HIT" | "MISS"): Response {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", ttlMs > 0 ? `private, max-age=${Math.ceil(ttlMs / 1000)}` : "no-store");
  headers.set("X-Cache", cacheStatus);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function rateLimitWallet(wallet: string): Response | null {
  const synthetic = new Request("http://insights.local", {
    headers: { "x-forwarded-for": `wallet:${wallet.trim().toLowerCase()}` },
  });
  return checkRateLimit(synthetic, INSIGHTS_WALLET_LIMIT);
}

export async function withInsightsGuard<Result>(
  request: Request,
  handler: () => Promise<Result> | Result,
): Promise<Result | Response> {
  const url = new URL(request.url);
  const workbench = workbenchFromPath(url.pathname);
  const ttlMs = MUTATING_PATHS.has(url.pathname) ? 0 : insightsTtlMs(workbench);

  const ipLimited = checkRateLimit(request, INSIGHTS_IP_LIMIT);
  if (ipLimited) return ipLimited;

  const { input, wallet } = await readNormalisedInput(request);
  if (wallet) {
    const walletLimited = rateLimitWallet(wallet);
    if (walletLimited) return walletLimited;
  }

  const invoke = async () => handler();

  const cacheEnabled = ttlMs > 0 && (process.env.VITEST !== "true" || request.headers.get("x-insights-cache-test") === "1");

  if (!cacheEnabled) {
    const result = await invoke();
    return result instanceof Response ? applyCacheHeaders(result, 0, "MISS") : result;
  }

  const key = cacheKey(workbench, request.method, input);
  const prior = serverCache.get<CachedInsightsResponse>(key);
  const cached = await getOrLoad<CachedInsightsResponse>({
    store: serverCache,
    key,
    ttlMs,
    loader: async () => {
      const result = await invoke();
      if (!(result instanceof Response)) {
        throw new Error("insights handler did not return a Response");
      }
      const body = await result.clone().json().catch(() => null);
      if (result.status !== 200 || body === null || result.headers.get("set-cookie")) {
        const error = new Error("uncacheable") as Error & { response?: Response };
        error.response = result;
        throw error;
      }
      return {
        status: result.status,
        body,
        headers: { "content-type": result.headers.get("content-type") ?? "application/json" },
      };
    },
  }).catch((error: Error & { response?: Response }) => {
    if (error.response) return { state: "miss" as const, uncacheable: error.response };
    throw error;
  });

  if ("uncacheable" in cached && cached.uncacheable) {
    return applyCacheHeaders(cached.uncacheable, ttlMs, "MISS");
  }

  if (cached.value) {
    const headers = new Headers(cached.value.headers);
    headers.set("Cache-Control", `private, max-age=${Math.ceil(ttlMs / 1000)}`);
    headers.set("X-Cache", prior.state === "fresh" ? "HIT" : "MISS");
    return new Response(JSON.stringify(cached.value.body), { status: cached.value.status, headers });
  }

  const result = await invoke();
  return result instanceof Response ? applyCacheHeaders(result, ttlMs, "MISS") : result;
}

export function resetInsightsGuardForTests() {
  serverCache.clear();
}
