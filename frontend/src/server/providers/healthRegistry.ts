// Shared health, circuit breaker and backoff for the providers workbenches call.
//
// Horizon, Stellar RPC, EVM RPC, DexScreener and GoPlus share one process-wide
// registry. An open breaker fails the next call immediately so a slow outage
// cannot be retried independently by every workbench.

export const SHARED_PROVIDERS = ["horizon", "stellar_rpc", "evm_rpc", "dexscreener", "goplus"] as const;

export type SharedProvider = (typeof SHARED_PROVIDERS)[number];
export type BreakerState = "closed" | "open" | "half_open";

export type ProviderHealthRecord = {
  provider: SharedProvider;
  state: BreakerState;
  consecutiveFailures: number;
  openedAt?: number;
  nextRetryAt?: number;
  lastLatencyMs?: number;
  lastError?: string;
  openCount: number;
};

export class ProviderUnavailableError extends Error {
  readonly code = "provider_unavailable";
  readonly retryable = true;

  constructor(
    readonly provider: SharedProvider,
    readonly retryAfterMs: number,
  ) {
    super(`Provider ${provider} is unavailable.`);
    this.name = "ProviderUnavailableError";
  }
}

type BreakerEntry = {
  state: BreakerState;
  consecutiveFailures: number;
  openedAt?: number;
  nextRetryAt?: number;
  lastLatencyMs?: number;
  lastError?: string;
  openCount: number;
  halfOpenInFlight: boolean;
};

export type ProviderRegistryConfig = {
  failureThreshold?: number;
  openMs?: number;
  maxOpenMs?: number;
  now?: () => number;
};

const DEFAULT_FAILURE_THRESHOLD = 3;
const DEFAULT_OPEN_MS = 30_000;
const DEFAULT_MAX_OPEN_MS = 300_000;

function boundedEnvInteger(name: string, fallback: number, minimum: number, maximum: number) {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value >= minimum && value <= maximum ? value : fallback;
}

export class ProviderHealthRegistry {
  private readonly entries = new Map<SharedProvider, BreakerEntry>();

  constructor(private readonly config: ProviderRegistryConfig = {}) {}

  private now() {
    return (this.config.now ?? Date.now)();
  }

  private threshold() {
    return this.config.failureThreshold ?? boundedEnvInteger("PROVIDER_CIRCUIT_FAILURE_THRESHOLD", DEFAULT_FAILURE_THRESHOLD, 1, 10);
  }

  private baseOpenMs() {
    return this.config.openMs ?? boundedEnvInteger("PROVIDER_CIRCUIT_OPEN_MS", DEFAULT_OPEN_MS, 1_000, 300_000);
  }

  private maxOpenMs() {
    return this.config.maxOpenMs ?? DEFAULT_MAX_OPEN_MS;
  }

  private backoffMs(openCount: number) {
    const raw = this.baseOpenMs() * 2 ** Math.max(0, openCount - 1);
    return Math.min(this.maxOpenMs(), raw);
  }

  private get(provider: SharedProvider): BreakerEntry {
    let entry = this.entries.get(provider);
    if (!entry) {
      entry = { state: "closed", consecutiveFailures: 0, openCount: 0, halfOpenInFlight: false };
      this.entries.set(provider, entry);
    }
    return entry;
  }

  private refresh(entry: BreakerEntry) {
    if (entry.state === "open" && entry.nextRetryAt !== undefined && this.now() >= entry.nextRetryAt) {
      entry.state = "half_open";
      entry.halfOpenInFlight = false;
    }
  }

  acquire(provider: SharedProvider): BreakerState {
    const entry = this.get(provider);
    this.refresh(entry);
    if (entry.state === "open" || (entry.state === "half_open" && entry.halfOpenInFlight)) {
      const retryAfterMs = Math.max(0, (entry.nextRetryAt ?? this.now()) - this.now());
      throw new ProviderUnavailableError(provider, retryAfterMs);
    }
    if (entry.state === "half_open") entry.halfOpenInFlight = true;
    return entry.state;
  }

  success(provider: SharedProvider, latencyMs: number) {
    const entry = this.get(provider);
    entry.state = "closed";
    entry.consecutiveFailures = 0;
    entry.openedAt = undefined;
    entry.nextRetryAt = undefined;
    entry.halfOpenInFlight = false;
    entry.openCount = 0;
    entry.lastLatencyMs = Math.max(0, latencyMs);
    entry.lastError = undefined;
  }

  failure(provider: SharedProvider, latencyMs: number, error?: string) {
    const entry = this.get(provider);
    entry.halfOpenInFlight = false;
    entry.lastLatencyMs = Math.max(0, latencyMs);
    entry.lastError = error;
    entry.consecutiveFailures += 1;
    if (entry.state === "half_open" || entry.consecutiveFailures >= this.threshold()) {
      entry.state = "open";
      entry.openCount += 1;
      entry.openedAt = this.now();
      entry.nextRetryAt = entry.openedAt + this.backoffMs(entry.openCount);
    }
  }

  state(provider: SharedProvider): BreakerState {
    const entry = this.entries.get(provider);
    if (!entry) return "closed";
    this.refresh(entry);
    return entry.state;
  }

  snapshot(): ProviderHealthRecord[] {
    return SHARED_PROVIDERS.map((provider) => {
      const entry = this.get(provider);
      this.refresh(entry);
      return {
        provider,
        state: entry.state,
        consecutiveFailures: entry.consecutiveFailures,
        openedAt: entry.openedAt,
        nextRetryAt: entry.nextRetryAt,
        lastLatencyMs: entry.lastLatencyMs,
        lastError: entry.lastError,
        openCount: entry.openCount,
      };
    });
  }

  reset() {
    this.entries.clear();
  }
}

const registryHolder = globalThis as typeof globalThis & {
  __goldenRaccoonProviderHealth?: ProviderHealthRegistry;
};

export function getProviderHealthRegistry(): ProviderHealthRegistry {
  registryHolder.__goldenRaccoonProviderHealth ??= new ProviderHealthRegistry();
  return registryHolder.__goldenRaccoonProviderHealth;
}

export function resetProviderHealthRegistryForTests() {
  getProviderHealthRegistry().reset();
}

export function isProviderUnavailableError(error: unknown): error is ProviderUnavailableError {
  return error instanceof ProviderUnavailableError || (
    typeof error === "object" &&
    error !== null &&
    (error as { name?: unknown }).name === "ProviderUnavailableError" &&
    (error as { code?: unknown }).code === "provider_unavailable"
  );
}

export function mapSharedProvider(provider: string): SharedProvider | undefined {
  if (provider === "stellar_horizon" || provider === "horizon") return "horizon";
  if (provider === "stellar_rpc" || provider === "evm_rpc" || provider === "dexscreener" || provider === "goplus") {
    return provider;
  }
  return undefined;
}
