import { NextResponse } from "next/server";
import { z } from "zod";
import { TOKEN_COMPARISON_LIMITS } from "@/server/research/token-comparison/limits";
import { SavedComparisonInputError, createComparisonSnapshot } from "@/server/research/token-comparison/savedComparison";
import { checkRateLimit } from "@/server/security/rateLimit";
import { withWorkbenchMetrics } from "@/server/observability/workbenchMetrics";

/**
 * Saves a comparison as a saved report.
 *
 * The result is an ordinary saved-report permalink (`/snapshots/<id>`): it is
 * read, downloaded and revoked through the existing snapshot routes, under the
 * existing rules. The stored document is the comparison that was shown, with
 * its window; its derived rows are rebuilt here from its own evidence before
 * anything is written.
 */
const createSchema = z
  .object({
    comparison: z.unknown(),
    expiresInSeconds: z.number().int().positive().optional(),
  })
  .strict();

function noStore(response: NextResponse) {
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}

function tooLarge() {
  return noStore(NextResponse.json({ error: "Comparison input exceeds 256 KiB." }, { status: 413 }));
}

async function handlePost(request: Request) {
  // Shares the creation budget of risk snapshots: one namespace, one limit.
  const rateLimited = checkRateLimit(request, { namespace: "risk-snapshots:create", limit: 10, windowMs: 60_000 });

  if (rateLimited) return rateLimited;

  const declaredLength = Number(request.headers.get("content-length") ?? 0);

  if (declaredLength > TOKEN_COMPARISON_LIMITS.maxSnapshotBytes) return tooLarge();

  const text = await request.text();

  if (Buffer.byteLength(text, "utf8") > TOKEN_COMPARISON_LIMITS.maxSnapshotBytes) return tooLarge();

  let body: unknown;

  try {
    body = JSON.parse(text);
  } catch {
    return noStore(NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }));
  }

  const parsed = createSchema.safeParse(body);

  if (!parsed.success) {
    return noStore(NextResponse.json({ error: "A comparison is required." }, { status: 400 }));
  }

  try {
    const created = await createComparisonSnapshot(parsed.data.comparison, { ttlSeconds: parsed.data.expiresInSeconds });

    return noStore(
      NextResponse.json(
        {
          ...created,
          shareUrl: `/snapshots/${created.id}`,
          downloadUrl: `/api/snapshots/${created.id}?download=1`,
        },
        { status: 201 },
      ),
    );
  } catch (error) {
    if (error instanceof SavedComparisonInputError || error instanceof z.ZodError || error instanceof TypeError) {
      return noStore(NextResponse.json({ error: error.message }, { status: 400 }));
    }

    console.error("Token comparison snapshot creation failed", error);
    return noStore(NextResponse.json({ error: "Comparison could not be saved." }, { status: 500 }));
  }
}

export const POST = withWorkbenchMetrics("token-comparison", handlePost);
