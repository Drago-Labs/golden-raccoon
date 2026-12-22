import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { EvidenceVerifier } from "@/components/research/registry-evidence/EvidenceVerifier";
import { lookupRegistryEvidence, type RegistryEvidenceReport } from "@/server/research/registry-evidence";
import { ASSET_KEY, VECTOR_SHA256, readVector, readerOf, snapshot } from "./fixtures";

function mockLookup(report: RegistryEvidenceReport, status = 200) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify({ report }), { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const linkedReport = () =>
  lookupRegistryEvidence({ network: "stellar-testnet", assetKey: ASSET_KEY }, { reader: readerOf(snapshot()) });

describe("EvidenceVerifier", () => {
  it("renders labelled inputs and the idle guidance", () => {
    render(<EvidenceVerifier />);
    expect(screen.getByLabelText("Asset key")).toBeDefined();
    expect((screen.getByLabelText("Network") as HTMLSelectElement).value).toBe("stellar-testnet");
    expect(screen.getByLabelText("Evidence bundle (JSON)")).toBeDefined();
    expect(screen.getByLabelText("Or load a bundle file")).toBeDefined();
    expect(screen.getByRole("button", { name: "Verify evidence" })).toBeDefined();
    expect(screen.getByTestId("registry-evidence-idle")).toBeDefined();
  });

  it("prefills the asset key and network from the page URL", () => {
    render(<EvidenceVerifier initialNetwork="stellar-pubnet" initialAssetKey="XLM" />);
    expect((screen.getByLabelText("Asset key") as HTMLInputElement).value).toBe("XLM");
    expect((screen.getByLabelText("Network") as HTMLSelectElement).value).toBe("stellar-pubnet");
  });

  it("recomputes the digest in the browser and shows a match in text", async () => {
    const fetchMock = mockLookup(await linkedReport());
    render(<EvidenceVerifier />);
    fireEvent.change(screen.getByLabelText("Evidence bundle (JSON)"), { target: { value: readVector("input.json") } });
    fireEvent.click(screen.getByRole("button", { name: "Verify evidence" }));

    const result = await screen.findByTestId("registry-evidence-result");
    expect(result.getAttribute("data-verdict")).toBe("match");
    expect(result.textContent).toContain("Verified: digests match");
    expect(result.textContent).toContain(VECTOR_SHA256);
    // Asset key and network came from the bundle; the bundle itself is never sent.
    const sent = JSON.parse(String((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body));
    expect(sent).toEqual({ network: "stellar-testnet", assetKey: ASSET_KEY });
    await waitFor(() =>
      expect(screen.getAllByRole("status").some((region) => region.textContent?.includes("Verified: digests match"))).toBe(true),
    );
  });

  it("shows a mismatch for an altered bundle", async () => {
    mockLookup(await linkedReport());
    render(<EvidenceVerifier initialAssetKey={ASSET_KEY} />);
    fireEvent.change(screen.getByLabelText("Evidence bundle (JSON)"), {
      target: { value: readVector("canonical.json").replace('"score":12', '"score":99') },
    });
    fireEvent.click(screen.getByRole("button", { name: "Verify evidence" }));

    const result = await screen.findByTestId("registry-evidence-result");
    expect(result.getAttribute("data-verdict")).toBe("mismatch");
    expect(result.textContent).toContain("Mismatch: digests differ");
  });

  it("explains a legacy publication without an on-chain digest", async () => {
    mockLookup(await lookupRegistryEvidence({ network: "stellar-testnet", assetKey: ASSET_KEY }, { reader: readerOf(snapshot({ evidence: null })) }));
    render(<EvidenceVerifier initialAssetKey={ASSET_KEY} />);
    fireEvent.change(screen.getByLabelText("Evidence bundle (JSON)"), { target: { value: readVector("input.json") } });
    fireEvent.click(screen.getByRole("button", { name: "Verify evidence" }));

    const result = await screen.findByTestId("registry-evidence-result");
    expect(result.getAttribute("data-verdict")).toBe("no_digest");
    expect(result.textContent).toContain("No on-chain evidence digest");
  });

  it("reports an invalid bundle without calling the registry when no asset key is given", async () => {
    const fetchMock = mockLookup(await linkedReport());
    render(<EvidenceVerifier />);
    fireEvent.change(screen.getByLabelText("Evidence bundle (JSON)"), { target: { value: "{ not json" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify evidence" }));

    expect((await screen.findByRole("alert")).textContent).toContain("not valid JSON");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks for input when both fields are empty", async () => {
    render(<EvidenceVerifier />);
    fireEvent.click(screen.getByRole("button", { name: "Verify evidence" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Enter an asset key");
  });
});
