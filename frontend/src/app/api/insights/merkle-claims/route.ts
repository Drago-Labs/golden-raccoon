import { NextResponse } from "next/server";
import { merkleClaimsRequestSchema, verifyMerkleClaim } from "@/server/research/merkle-claims";
import { evaluateCapability } from "@/server/security/authz";
import { checkRateLimit } from "@/server/security/rateLimit";
import { resolveWalletSession } from "@/server/security/walletSession";
import { withWorkbenchMetrics } from "@/server/observability/workbenchMetrics";

export const dynamic = "force-dynamic";

async function handlePost(request: Request) {
  const rateLimited = checkRateLimit(request, { namespace: "merkle-claims:read", limit: 10, windowMs: 60_000 });
  if (rateLimited) return rateLimited;

  const body = await request.json().catch(() => null);
  const parsed = merkleClaimsRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_request", details: parsed.error.flatten() }, { status: 400 });
  }

  const session = resolveWalletSession(request, { suppliedWallet: parsed.data.walletAddress });
  if (session.response) return session.response;
  const walletAddress = session.wallet!;

  const authz = evaluateCapability(
    { kind: "wallet", walletAddress, walletHash: "merkle-claims", chainFamily: "evm", network: parsed.data.network },
    "portfolio:read",
    { walletAddress, network: parsed.data.network },
  );
  if (!authz.allowed) return NextResponse.json({ error: "auth_error", reason: authz.reason }, { status: 403 });

  const result = await verifyMerkleClaim(parsed.data);
  return NextResponse.json(result, {
    status: result.state === "unavailable" ? 503 : 200,
    headers: { "cache-control": "no-store" },
  });
}

export const POST = withWorkbenchMetrics("merkle-claims", handlePost);
