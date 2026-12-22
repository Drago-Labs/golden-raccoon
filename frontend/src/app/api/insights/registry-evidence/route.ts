import { NextResponse, type NextRequest } from "next/server";
import { checkRateLimit } from "@/server/security/rateLimit";
import { RegistryEvidenceError, lookupRegistryEvidence } from "@/server/research/registry-evidence";
import { withWorkbenchMetrics } from "@/server/observability/workbenchMetrics";

export const dynamic = "force-dynamic";

const noStore = { "cache-control": "no-store" } as const;
const MAX_REQUEST_BYTES = 2_048;

/**
 * Read-only lookup of the evidence digest the Risk Registry holds for an asset.
 * The evidence bundle itself is never sent here: it is hashed in the browser.
 */
async function handlePost(request: NextRequest) {
  const rateLimited = checkRateLimit(request, { namespace: "registry-evidence", limit: 30, windowMs: 60_000 });
  if (rateLimited) return rateLimited;

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_REQUEST_BYTES) {
    return NextResponse.json({ error: "payload_too_large", limitBytes: MAX_REQUEST_BYTES }, { status: 413 });
  }

  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_REQUEST_BYTES) {
      return NextResponse.json({ error: "payload_too_large", limitBytes: MAX_REQUEST_BYTES }, { status: 413 });
    }
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400, headers: noStore });
  }

  try {
    const report = await lookupRegistryEvidence(body);
    return NextResponse.json(
      { report },
      {
        status: report.state === "unavailable" ? 503 : 200,
        headers: report.state === "unavailable" ? { ...noStore, "Retry-After": "15" } : noStore,
      },
    );
  } catch (error) {
    if (error instanceof RegistryEvidenceError) {
      return NextResponse.json({ error: error.code, message: error.message }, { status: 400, headers: noStore });
    }
    return NextResponse.json({ error: "registry_evidence_failed" }, { status: 500, headers: noStore });
  }
}

export const POST = withWorkbenchMetrics("registry-evidence", handlePost);
