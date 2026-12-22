import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { workbenches, workbenchStates } from "@/server/operations/workbenches/catalog";
import { setWorkbenchState, workbenchAudit } from "@/server/operations/workbenches/store";
import { checkRateLimit } from "@/server/security/rateLimit";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  workbench: z.enum(workbenches),
  state: z.enum(workbenchStates),
  reason: z.string().trim().min(1).max(250),
}).strict();

function reply(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function authorize(request: NextRequest) {
  const limited = checkRateLimit(request, { namespace: "workbench-ops", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  const expected = Buffer.from(process.env.WORKBENCH_OPERATOR_TOKEN ?? "");
  const provided = Buffer.from(request.headers.get("x-operator-token") ?? "");
  if (expected.length < 24 || provided.length !== expected.length || !timingSafeEqual(expected, provided)) {
    return reply({ error: "operator_unauthorized" }, 401);
  }
}

export async function GET(request: NextRequest) {
  const rejected = authorize(request);
  if (rejected) return rejected;
  try {
    const audit = await workbenchAudit();
    return audit ? reply(audit) : reply({ error: "workbench_storage_unconfigured" }, 503);
  } catch {
    return reply({ error: "workbench_flags_unavailable" }, 503);
  }
}

export async function POST(request: NextRequest) {
  const rejected = authorize(request);
  if (rejected) return rejected;
  const update = updateSchema.safeParse(await request.json().catch(() => null));
  if (!update.success) return reply({ error: "invalid_workbench_update" }, 400);
  try {
    await setWorkbenchState(update.data.workbench, update.data.state, update.data.reason);
    return reply({ ok: true });
  } catch {
    return reply({ error: "workbench_flags_unavailable" }, 503);
  }
}
