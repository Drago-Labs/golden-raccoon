import { z } from "zod";
import { checkRateLimit } from "@/server/security/rateLimit";
import { resolveWalletSession } from "@/server/security/walletSession";
import { researchSelectionSchema } from "@/server/research/scheduled-watchlist/model";
import { scheduledClassicAsset } from "@/server/research/scheduled-watchlist/runner";
import { changeResearch, readOwnedResearch } from "@/server/research/scheduled-watchlist/store";

const bodySchema = z.object({ workbenches: researchSelectionSchema });
const respond = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  const limited = checkRateLimit(request, { namespace: "watchlist:research:read", limit: 60, windowMs: 60_000 });
  if (limited) return limited;
  const session = resolveWalletSession(request);
  if (session.response) return session.response;
  const { id } = await context.params;
  try {
    const entry = await readOwnedResearch(id, session.wallet!);
    if (!entry) return respond({ code: "NOT_FOUND" }, 404);
    return respond({ workbenches: entry.researchWorkbenches ?? [], history: entry.researchHistory ?? [] });
  } catch {
    return respond({ code: "STORAGE_UNAVAILABLE" }, 503);
  }
}

export async function PUT(request: Request, context: RouteContext) {
  const limited = checkRateLimit(request, { namespace: "watchlist:research:write", limit: 20, windowMs: 60_000 });
  if (limited) return limited;
  const session = resolveWalletSession(request);
  if (session.response) return session.response;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return respond({ code: "INVALID_WORKBENCHES" }, 400);
  const { id } = await context.params;
  try {
    const entry = await readOwnedResearch(id, session.wallet!);
    if (!entry) return respond({ code: "NOT_FOUND" }, 404);
    if (parsed.data.workbenches.length && !scheduledClassicAsset(entry)) {
      return respond({ code: "UNSUPPORTED_ASSET" }, 422);
    }
    const updated = await changeResearch(id, session.wallet!, parsed.data.workbenches, new Date().toISOString());
    if (!updated) return respond({ code: "NOT_FOUND" }, 404);
    return respond({ workbenches: updated.researchWorkbenches ?? [], history: updated.researchHistory ?? [] });
  } catch {
    return respond({ code: "STORAGE_UNAVAILABLE" }, 503);
  }
}
