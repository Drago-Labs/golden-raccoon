import { NextResponse, type NextRequest } from "next/server";
import { gateFeature } from "@/server/features/evaluator";
import { TOKEN_COMPARISON_LIMITS } from "@/server/research/token-comparison/limits";
import { TokenComparisonError, compareTokens, createProductionDeps } from "@/server/research/token-comparison/service";
import { checkRateLimit } from "@/server/security/rateLimit";
import { withWorkbenchMetrics } from "@/server/observability/workbenchMetrics";

/**
 * Read-only comparison of two different assets.
 *
 * The handler fixes nothing itself: the service fixes one data window before
 * either asset is fetched and reads both against it. Nothing is stored here —
 * saving a comparison is a separate, explicit request — and the response is
 * never cacheable, because a cached comparison would be a second window.
 */
export const dynamic = "force-dynamic";

const noStore = { "cache-control": "no-store" } as const;

async function handlePost(request: NextRequest) {
  // Two risk reports per request: the limit is well below the single-scan one.
  const rateLimited = checkRateLimit(request, { namespace: "token-comparison", limit: 8, windowMs: 60_000 });

  if (rateLimited) return rateLimited;

  const declaredLength = Number(request.headers.get("content-length") ?? "0");

  if (Number.isFinite(declaredLength) && declaredLength > TOKEN_COMPARISON_LIMITS.maxRequestBytes) {
    return NextResponse.json(
      { error: "payload_too_large", limitBytes: TOKEN_COMPARISON_LIMITS.maxRequestBytes },
      { status: 413, headers: noStore },
    );
  }

  let text: string;

  try {
    text = await request.text();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400, headers: noStore });
  }

  if (Buffer.byteLength(text, "utf8") > TOKEN_COMPARISON_LIMITS.maxRequestBytes) {
    return NextResponse.json(
      { error: "payload_too_large", limitBytes: TOKEN_COMPARISON_LIMITS.maxRequestBytes },
      { status: 413, headers: noStore },
    );
  }

  let body: unknown;

  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400, headers: noStore });
  }

  // The comparison runs the token scan, so it honours the token scan's gate.
  const gate = gateFeature("scan_token", "");

  if (!gate.enabled) {
    return NextResponse.json(
      { error: "feature_disabled", feature: "scan_token", message: gate.detail },
      { status: 403, headers: noStore },
    );
  }

  try {
    const comparison = await compareTokens(body, createProductionDeps());

    return NextResponse.json({ comparison }, { headers: noStore });
  } catch (error) {
    if (error instanceof TokenComparisonError) {
      return NextResponse.json(
        { error: error.code, message: error.message, details: error.details },
        { status: error.status, headers: noStore },
      );
    }

    return NextResponse.json({ error: "token_comparison_failed" }, { status: 500, headers: noStore });
  }
}

export const POST = withWorkbenchMetrics("token-comparison", handlePost);
