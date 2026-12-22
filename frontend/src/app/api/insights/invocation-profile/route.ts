import { NextResponse, type NextRequest } from "next/server";
import { checkRateLimit } from "@/server/security/rateLimit";
import {
  INVOCATION_PROFILE_LIMITS,
  InvocationProfileError,
  profileInvocations,
} from "@/server/research/invocation-profile";
import { withWorkbenchMetrics } from "@/server/observability/workbenchMetrics";

export const dynamic = "force-dynamic";

const noStore = { "cache-control": "no-store" } as const;

/** Read-only Soroban invocation profile. Never submits a transaction. */
async function handlePost(request: NextRequest) {
  const rateLimited = checkRateLimit(request, {
    namespace: "invocation-profile",
    limit: 20,
    windowMs: 60_000,
  });
  if (rateLimited) return rateLimited;

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > INVOCATION_PROFILE_LIMITS.maxRequestBytes) {
    return NextResponse.json(
      { error: "payload_too_large", limitBytes: INVOCATION_PROFILE_LIMITS.maxRequestBytes },
      { status: 413 },
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(await request.text());
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400, headers: noStore });
  }

  try {
    const report = await profileInvocations(body);
    return NextResponse.json(
      { report },
      {
        status: report.state === "unavailable" ? 503 : 200,
        headers: report.state === "unavailable" ? { ...noStore, "Retry-After": "15" } : noStore,
      },
    );
  } catch (error) {
    if (error instanceof InvocationProfileError) {
      const status =
        error.code === "not_found"
          ? 404
          : error.code === "response_too_large"
            ? 413
            : error.code === "timeout"
              ? 504
              : 400;
      return NextResponse.json({ error: error.code, message: error.message }, { status, headers: noStore });
    }
    return NextResponse.json({ error: "invocation_profile_failed" }, { status: 500, headers: noStore });
  }
}

export const POST = withWorkbenchMetrics("invocation-profile", handlePost);
