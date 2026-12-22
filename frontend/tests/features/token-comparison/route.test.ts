import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TokenComparisonReport } from "@/server/research/token-comparison/schema";
import { AQUA, AQUA_INPUT, FULL_REQUEST, USDC_INPUT, fixtureDeps, shiftedScan, snapshotAdapter, type FixtureOptions } from "./fixtures";

vi.mock("@/server/security/rateLimit", () => ({ checkRateLimit: () => null }));

const state = vi.hoisted(() => ({ options: {} as Record<string, unknown>, gate: { enabled: true, detail: "" } }));
const storage = snapshotAdapter();

// The route builds production dependencies itself, so they are replaced at the
// module boundary with the recorded fixtures.
vi.mock("@/server/research/token-comparison/service", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/research/token-comparison/service")>();

  return { ...actual, createProductionDeps: () => fixtureDeps(state.options as FixtureOptions) };
});

vi.mock("@/server/features/evaluator", () => ({ gateFeature: () => state.gate }));

vi.mock("@/server/snapshots/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/snapshots/store")>();

  return {
    ...actual,
    getSnapshotStorageAdapter: async () => storage,
    readRiskSnapshot: (id: string) => actual.readRiskSnapshot(id, storage),
    revokeRiskSnapshot: (id: string, token: string) => actual.revokeRiskSnapshot(id, token, storage),
  };
});

const { POST: comparePOST } = await import("@/app/api/insights/token-comparison/route");
const { POST: savePOST } = await import("@/app/api/insights/token-comparison/snapshots/route");
const { GET: readGET } = await import("@/app/api/snapshots/[id]/route");
const { POST: revokePOST } = await import("@/app/api/snapshots/[id]/revoke/route");

function post(url: string, body: unknown, headers: Record<string, string> = {}): NextRequest {
  return new NextRequest(`http://localhost${url}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function compare(body: unknown = FULL_REQUEST): Promise<TokenComparisonReport> {
  const response = await comparePOST(post("/api/insights/token-comparison", body));

  expect(response.status).toBe(200);

  return (await response.json()).comparison;
}

function context(id: string) {
  return { params: Promise.resolve({ id }) };
}

beforeEach(() => {
  state.options = {};
  state.gate = { enabled: true, detail: "" };
});

describe("POST /api/insights/token-comparison", () => {
  it("returns a comparison with its window and is never cacheable", async () => {
    const response = await comparePOST(post("/api/insights/token-comparison", FULL_REQUEST));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(payload.comparison.window.asOf).toBe("2026-12-01T12:00:00.000Z");
    expect(payload.comparison.windowStatement).toContain("one data window");
    expect(payload.comparison.rows.length).toBeGreaterThan(0);
  });

  it("returns 200 with not-comparable rows when one side is stale", async () => {
    state.options = { scans: { [AQUA]: () => shiftedScan(AQUA, -3_600) } };

    const comparison = await compare();

    expect(comparison.coverage.state).toBe("partial");
    expect(comparison.rows.find((row) => row.key === "risk.buy_risk")?.difference).toBe("not_comparable");
  });

  it("maps typed request errors to their status", async () => {
    const identical = await comparePOST(post("/api/insights/token-comparison", { left: USDC_INPUT, right: USDC_INPUT }));
    const workbench = await comparePOST(post("/api/insights/token-comparison", { left: USDC_INPUT, right: AQUA_INPUT, workbenches: ["toml-health"] }));
    const missing = await comparePOST(post("/api/insights/token-comparison", { left: USDC_INPUT }));

    expect(identical.status).toBe(400);
    await expect(identical.json()).resolves.toMatchObject({ error: "identical_inputs" });
    expect(workbench.status).toBe(400);
    await expect(workbench.json()).resolves.toMatchObject({ error: "unsupported_workbench" });
    expect(missing.status).toBe(400);
    await expect(missing.json()).resolves.toMatchObject({ error: "invalid_request" });
    expect(missing.headers.get("cache-control")).toBe("no-store");
  });

  it("rejects invalid JSON and oversized payloads", async () => {
    const invalid = await comparePOST(post("/api/insights/token-comparison", "not-json"));
    const declared = await comparePOST(post("/api/insights/token-comparison", "{}", { "content-length": "999999" }));
    const actual = await comparePOST(post("/api/insights/token-comparison", JSON.stringify({ left: { query: "x".repeat(9_000) } })));

    expect(invalid.status).toBe(400);
    await expect(invalid.json()).resolves.toMatchObject({ error: "invalid_json" });
    expect(declared.status).toBe(413);
    expect(actual.status).toBe(413);
  });

  it("honours the token scan feature gate", async () => {
    state.gate = { enabled: false, detail: "Token scan is disabled." };

    const response = await comparePOST(post("/api/insights/token-comparison", FULL_REQUEST));

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({ error: "feature_disabled", feature: "scan_token" });
  });
});

describe("saving and opening a comparison permalink", () => {
  it("saves a comparison and serves the stored document from the saved-report permalink", async () => {
    const comparison = await compare();
    const saved = await savePOST(post("/api/insights/token-comparison/snapshots", { comparison }));
    const created = await saved.json();

    expect(saved.status).toBe(201);
    expect(saved.headers.get("cache-control")).toContain("no-store");
    expect(created.shareUrl).toBe(`/snapshots/${created.id}`);
    expect(created.downloadUrl).toBe(`/api/snapshots/${created.id}?download=1`);

    const read = await readGET(new Request(`http://localhost/api/snapshots/${created.id}`), context(created.id));
    const payload = await read.json();

    expect(read.status).toBe(200);
    expect(payload.snapshot.kind).toBe("token_comparison");
    expect(payload.snapshot.document.comparison.window).toEqual(comparison.window);
    expect(payload.snapshot.document.comparison.rows).toEqual(comparison.rows);

    const download = await readGET(new Request(`http://localhost/api/snapshots/${created.id}?download=1`), context(created.id));

    expect(download.headers.get("content-disposition")).toContain(`golden-raccoon-${created.id}.json`);
  });

  it("revokes only with the revocation token, after which the permalink fails closed", async () => {
    const created = await (await savePOST(post("/api/insights/token-comparison/snapshots", { comparison: await compare() }))).json();
    const denied = await revokePOST(post(`/api/snapshots/${created.id}/revoke`, { revocationToken: "w".repeat(43) }), context(created.id));

    expect(denied.status).toBe(403);
    expect((await readGET(new Request(`http://localhost/api/snapshots/${created.id}`), context(created.id))).status).toBe(200);

    const revoked = await revokePOST(post(`/api/snapshots/${created.id}/revoke`, { revocationToken: created.revocationToken }), context(created.id));

    expect(revoked.status).toBe(200);

    const read = await readGET(new Request(`http://localhost/api/snapshots/${created.id}`), context(created.id));

    expect(read.status).toBe(410);
    await expect(read.json()).resolves.toMatchObject({ code: "revoked" });
  });

  it("rejects a body without a comparison, a malformed comparison and an oversized body", async () => {
    const empty = await savePOST(post("/api/insights/token-comparison/snapshots", {}));
    const malformed = await savePOST(post("/api/insights/token-comparison/snapshots", { comparison: { window: {} } }));
    const unknownField = await savePOST(post("/api/insights/token-comparison/snapshots", { comparison: await compare(), walletAddress: "G" }));
    const oversized = await savePOST(post("/api/insights/token-comparison/snapshots", "{}", { "content-length": "9999999" }));

    expect(empty.status).toBe(400);
    expect(malformed.status).toBe(400);
    expect(unknownField.status).toBe(400);
    expect(oversized.status).toBe(413);
  });

  it("stores server-derived rows even when the caller edits them", async () => {
    state.options = { scans: { [AQUA]: () => shiftedScan(AQUA, -3_600) } };

    const comparison = await compare();

    for (const row of comparison.rows) row.difference = "equal";

    const created = await (await savePOST(post("/api/insights/token-comparison/snapshots", { comparison }))).json();
    const payload = await (await readGET(new Request(`http://localhost/api/snapshots/${created.id}`), context(created.id))).json();
    const stored: TokenComparisonReport = payload.snapshot.document.comparison;

    expect(stored.rows.find((row) => row.key === "risk.buy_risk")?.difference).toBe("not_comparable");
  });

  it("still returns 404 for an id that is neither a risk snapshot nor a comparison", async () => {
    const id = "snapshot_00000000-0000-4000-8000-000000000000";
    const read = await readGET(new Request(`http://localhost/api/snapshots/${id}`), context(id));

    expect(read.status).toBe(404);
  });
});
