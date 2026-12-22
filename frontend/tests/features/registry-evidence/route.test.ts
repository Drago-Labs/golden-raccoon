import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/insights/registry-evidence/route";

function post(body: string, headers: Record<string, string> = {}) {
  return POST(new NextRequest("http://localhost/api/insights/registry-evidence", { method: "POST", headers, body }));
}

describe("registry evidence route", () => {
  it("rejects invalid JSON", async () => {
    expect((await post("not json")).status).toBe(400);
  });

  it("rejects oversized payloads", async () => {
    expect((await post("{}", { "content-length": "999999" })).status).toBe(413);
    expect((await post(JSON.stringify({ network: "stellar-testnet", assetKey: "x".repeat(4000) }))).status).toBe(413);
  });

  it("rejects unsupported networks and empty asset keys", async () => {
    const wrongNetwork = await post(JSON.stringify({ network: "ethereum", assetKey: "XLM" }));
    expect(wrongNetwork.status).toBe(400);
    expect(await wrongNetwork.json()).toMatchObject({ error: "invalid_request" });
    expect((await post(JSON.stringify({ network: "stellar-testnet", assetKey: " " }))).status).toBe(400);
  });
});
