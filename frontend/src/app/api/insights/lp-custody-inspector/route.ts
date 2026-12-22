import { NextResponse } from "next/server";
import { inspectLpCustody, lpCustodyRequestSchema } from "@/server/research/lp-custody-inspector";
import { evaluateCapability } from "@/server/security/authz";
import { checkRateLimit } from "@/server/security/rateLimit";
import { resolveWalletSession } from "@/server/security/walletSession";
import { withWorkbenchMetrics } from "@/server/observability/workbenchMetrics";

export const dynamic = "force-dynamic";

async function handlePost(request: Request) {
  const rateLimited = checkRateLimit(request, { namespace: "lp-custody-inspector:read", limit: 20, windowMs: 60_000 });
  if (rateLimited) return rateLimited;

  const body = await request.json().catch(() => null);
  const parsed = lpCustodyRequestSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "invalid_request", details: parsed.error.flatten() }, { status: 400 });

  const session = resolveWalletSession(request, { suppliedWallet: parsed.data.walletAddress });
  if (session.response) return session.response;
  const walletAddress = session.wallet!;
  const authz = evaluateCapability(
    { kind: "wallet", walletAddress, walletHash: "lp-custody-inspector", chainFamily: "evm", network: parsed.data.network },
    "portfolio:read",
    { walletAddress, network: parsed.data.network },
  );
  if (!authz.allowed) return NextResponse.json({ error: "auth_error", reason: authz.reason }, { status: 403 });

  const result = await inspectLpCustody(parsed.data);
  return NextResponse.json(result, { status: result.state === "unavailable" ? 503 : 200, headers: { "cache-control": "no-store" } });
}

export const POST = withWorkbenchMetrics("lp-custody-inspector", handlePost);
