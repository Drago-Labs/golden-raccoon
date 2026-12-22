import { NextResponse, type NextRequest } from "next/server";
import { FRONTEND_INTEGRITY_LIMITS, analyseFrontendIntegrity } from "@/server/research/frontend-integrity";
import { withWorkbenchMetrics } from "@/server/observability/workbenchMetrics";
export const dynamic = "force-dynamic";
const noStore = { "cache-control": "no-store" } as const;
async function handlePost(request: NextRequest) {
  const text = await request.text();
  if (text.length > FRONTEND_INTEGRITY_LIMITS.maxRequestBytes) {
    return NextResponse.json({ error: "payload_too_large" }, { status: 413, headers: noStore });
  }
  try { JSON.parse(text); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400, headers: noStore }); }
  return NextResponse.json(analyseFrontendIntegrity(JSON.parse(text)), { headers: noStore });
}

export const POST = withWorkbenchMetrics("frontend-integrity", handlePost);
