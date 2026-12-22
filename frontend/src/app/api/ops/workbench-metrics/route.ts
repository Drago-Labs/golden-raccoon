import { NextResponse } from "next/server";
import { getWorkbenchMetricsSnapshot } from "@/server/observability/workbenchMetrics";
import { evaluateCapability, subjectFromRequest } from "@/server/security/authz";
import { checkRateLimit } from "@/server/security/rateLimit";

export const dynamic = "force-dynamic";

export const AUTHZ_CAPABILITY = "operations:read" as const;

const noStore = { "cache-control": "no-store" } as const;

/**
 * Per-workbench latency and error metrics for the operations dashboard.
 *
 * Read-only. The payload holds workbench ids, provider names, counts and
 * durations only — never addresses, asset identifiers or query inputs.
 */
export async function GET(request: Request) {
  const rateLimited = checkRateLimit(request, { namespace: "ops:workbench-metrics", limit: 60, windowMs: 60_000 });
  if (rateLimited) return rateLimited;

  const authz = evaluateCapability(subjectFromRequest(request), AUTHZ_CAPABILITY);
  if (!authz.allowed) {
    return NextResponse.json({ error: "auth_error", reason: authz.reason }, { status: 403, headers: noStore });
  }

  return NextResponse.json(getWorkbenchMetricsSnapshot(), { headers: noStore });
}
