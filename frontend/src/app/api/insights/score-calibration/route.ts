import { NextResponse, type NextRequest } from "next/server";
import { checkRateLimit } from "@/server/security/rateLimit";
import { ScoreCalibrationError } from "@/server/research/score-calibration/errors";
import { SCORE_CALIBRATION_LIMITS } from "@/server/research/score-calibration/limits";
import { detectDepeg, detectIncident, detectLargeDrawdown } from "@/server/research/score-calibration/outcomeDetection";
import { readScoreSnapshots } from "@/server/research/score-calibration/snapshotReader";
import { buildCalibrationReport } from "@/server/research/score-calibration/service";
import { withWorkbenchMetrics } from "@/server/observability/workbenchMetrics";

/**
 * Read-only score calibration report.
 *
 * Reads historical score snapshots and outcome evidence under published
 * bounds. Writes nothing, never touches the snapshot history's storage,
 * and never retrains or adjusts the scoring model.
 */
export const dynamic = "force-dynamic";

const noStore = { "cache-control": "no-store" } as const;

async function handlePost(request: NextRequest) {
  const rateLimited = checkRateLimit(request, { namespace: "score-calibration", limit: 20, windowMs: 60_000 });
  if (rateLimited) {
    return rateLimited;
  }

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > SCORE_CALIBRATION_LIMITS.maxRequestBytes) {
    return NextResponse.json({ error: "payload_too_large", limitBytes: SCORE_CALIBRATION_LIMITS.maxRequestBytes }, { status: 413 });
  }

  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > SCORE_CALIBRATION_LIMITS.maxRequestBytes) {
      return NextResponse.json({ error: "payload_too_large", limitBytes: SCORE_CALIBRATION_LIMITS.maxRequestBytes }, { status: 413 });
    }
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  try {
    const report = await buildCalibrationReport(body, {
      readScoreSnapshots,
      detectLargeDrawdown,
      detectDepeg,
      detectIncident,
    });
    return NextResponse.json({ report }, { headers: noStore });
  } catch (error) {
    if (error instanceof ScoreCalibrationError) {
      return NextResponse.json(
        { error: error.code, message: error.message, details: error.details },
        { status: error.code === "payload_too_large" ? 413 : 400, headers: noStore },
      );
    }
    return NextResponse.json({ error: "score_calibration_failed" }, { status: 500, headers: noStore });
  }
}

export const POST = withWorkbenchMetrics("score-calibration", handlePost);
