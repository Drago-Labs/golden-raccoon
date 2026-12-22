import { timingSafeEqual } from "node:crypto";
import { runScheduledResearch } from "@/server/research/scheduled-watchlist/runner";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const provided = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret ?? ""}`);
  if (!secret || provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    return Response.json({ code: "UNAUTHORIZED" }, { status: 401 });
  }

  try {
    return Response.json(await runScheduledResearch(), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ code: "RESEARCH_JOB_FAILED" }, { status: 503 });
  }
}
