// Provider label resolution for outbound calls made by workbenches.
//
// The label is always one of PROVIDER_NAMES. Hostnames, paths and query
// strings are never used as labels: several workbenches fetch user-supplied
// domains, so a raw host would be both unbounded and user data.

export const PROVIDER_NAMES = [
  "stellar_horizon",
  "stellar_rpc",
  "evm_rpc",
  "dexscreener",
  "goplus",
  "block_explorer",
  "github",
  "package_registry",
  "certificate_transparency",
  "rdap",
  "circle",
  "stellarbeat",
  "stellar_expert",
  "content_gateway",
  "public_https",
  "other",
] as const;

export type ProviderName = (typeof PROVIDER_NAMES)[number];

export function isProviderName(value: unknown): value is ProviderName {
  return typeof value === "string" && (PROVIDER_NAMES as readonly string[]).includes(value);
}

type HostRule = { provider: ProviderName; test: (host: string) => boolean };

const suffix = (...suffixes: string[]) => (host: string) => suffixes.some((value) => host === value || host.endsWith(`.${value}`));

const HOST_RULES: HostRule[] = [
  { provider: "stellar_horizon", test: (host) => host.startsWith("horizon") || host.includes(".horizon") },
  { provider: "dexscreener", test: suffix("dexscreener.com") },
  { provider: "goplus", test: suffix("gopluslabs.io") },
  {
    provider: "stellar_rpc",
    test: (host) => host.includes("soroban") || /^rpc[.-].*stellar\.org$/.test(host),
  },
  { provider: "stellarbeat", test: suffix("stellarbeat.io") },
  { provider: "stellar_expert", test: suffix("stellar.expert") },
  { provider: "github", test: suffix("github.com", "githubusercontent.com") },
  { provider: "package_registry", test: suffix("registry.npmjs.org", "crates.io") },
  { provider: "certificate_transparency", test: suffix("crt.sh") },
  { provider: "rdap", test: suffix("rdap.org") },
  { provider: "circle", test: suffix("circle.com") },
  { provider: "content_gateway", test: suffix("ipfs.io", "arweave.net") },
  {
    provider: "block_explorer",
    test: suffix("etherscan.io", "basescan.org", "arbiscan.io", "polygonscan.com", "bscscan.com", "snowtrace.io"),
  },
  {
    provider: "evm_rpc",
    test: (host) =>
      suffix("publicnode.com", "alchemy.com", "infura.io", "quiknode.pro", "ankr.com", "llamarpc.com")(host) ||
      /(?:^|[.-])rpc(?:[.-]|$)/.test(host),
  },
];

function hostOf(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    return new URL(value).hostname.toLowerCase();
  } catch {
    return undefined;
  }
}

function configuredProvider(host: string): ProviderName | undefined {
  const configured: Array<[ProviderName, string | undefined]> = [
    ["stellar_horizon", process.env.HORIZON_URL],
    ["stellar_horizon", process.env.STELLAR_HORIZON_URL],
    ["stellar_rpc", process.env.STELLAR_RPC_URL],
    ["stellar_rpc", process.env.SOROBAN_RPC_URL],
    ["evm_rpc", process.env.EVM_RPC_URL],
  ];
  for (const [provider, url] of configured) {
    if (hostOf(url) === host) return provider;
  }
  return undefined;
}

function urlOf(input: unknown): string | undefined {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  if (input && typeof input === "object" && typeof (input as { url?: unknown }).url === "string") {
    return (input as { url: string }).url;
  }
  return undefined;
}

/** Resolves the bounded provider label for a `fetch` input. Unknown or unparsable targets map to `other`. */
export function resolveProviderName(input: unknown): ProviderName {
  const host = hostOf(urlOf(input));
  if (!host) return "other";
  return configuredProvider(host) ?? HOST_RULES.find((rule) => rule.test(host))?.provider ?? "other";
}
