"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { LiveRegion } from "@/components/a11y/LiveRegion";
import { StatusBadge } from "@/components/a11y/StatusBadge";
import {
  MAX_EVIDENCE_BUNDLE_BYTES,
  parseEvidenceBundle,
  verifyEvidenceBundle,
  type EvidenceVerification,
} from "@/lib/stellar/evidenceDigest";
import type { RegistryEvidenceReport } from "@/server/research/registry-evidence/schema";
import { describeEvidenceVerdict } from "./verdict";

type Network = "stellar-testnet" | "stellar-pubnet";

type View =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; report: RegistryEvidenceReport; verification: EvidenceVerification | null };

function DigestRow({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg bg-black/20 px-3 py-2">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="break-all font-mono text-xs">{value ?? "Not available"}</dd>
    </div>
  );
}

export function EvidenceVerifier({
  initialNetwork = "stellar-testnet",
  initialAssetKey = "",
}: {
  initialNetwork?: Network;
  initialAssetKey?: string;
}) {
  const [network, setNetwork] = useState<Network>(initialNetwork);
  const [assetKey, setAssetKey] = useState(initialAssetKey);
  const [bundleText, setBundleText] = useState("");
  const [fileNotice, setFileNotice] = useState("");
  const [view, setView] = useState<View>({ status: "idle" });
  const requestRef = useRef(0);

  async function loadFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_EVIDENCE_BUNDLE_BYTES * 2) {
      setFileNotice(`${file.name} is too large to be an evidence bundle.`);
      return;
    }
    setBundleText(await file.text());
    setFileNotice(`Loaded ${file.name}.`);
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;

    // When no asset key was typed, take the subject from the bundle itself.
    let lookupNetwork = network;
    let lookupAssetKey = assetKey.trim();
    const suppliedBundle = bundleText.trim();
    if (!lookupAssetKey && suppliedBundle) {
      try {
        const bundle = parseEvidenceBundle(suppliedBundle);
        lookupAssetKey = bundle.assetKey;
        if (bundle.network === "stellar-testnet" || bundle.network === "stellar-pubnet") lookupNetwork = bundle.network;
        setAssetKey(lookupAssetKey);
        setNetwork(lookupNetwork);
      } catch (error) {
        setView({ status: "error", message: error instanceof Error ? error.message : "Evidence bundle is not valid." });
        return;
      }
    }
    if (!lookupAssetKey) {
      setView({ status: "error", message: "Enter an asset key or supply an evidence bundle." });
      return;
    }

    setView({ status: "loading" });
    try {
      const response = await fetch("/api/insights/registry-evidence", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ network: lookupNetwork, assetKey: lookupAssetKey }),
      });
      const body = (await response.json()) as { report?: RegistryEvidenceReport; message?: string; error?: string };
      if (requestRef.current !== requestId) return;
      if (!body.report) {
        setView({ status: "error", message: body.message ?? body.error ?? "The registry lookup failed." });
        return;
      }

      // The digest is recomputed here, in the browser, from the supplied bytes.
      const verification = suppliedBundle
        ? await verifyEvidenceBundle({
            bundleText: suppliedBundle,
            onchainDigest: body.report.evidence?.digest,
            expected: { network: body.report.network, assetKey: body.report.assetKey },
          })
        : null;
      if (requestRef.current !== requestId) return;
      setView({ status: "ready", report: body.report, verification });
    } catch {
      if (requestRef.current !== requestId) return;
      setView({ status: "error", message: "The registry lookup failed. Check your connection and try again." });
    }
  }

  const loading = view.status === "loading";
  const verdict = view.status === "ready" ? describeEvidenceVerdict(view.report, view.verification) : null;
  const computedDigest =
    view.status === "ready" && view.verification && "computedDigest" in view.verification
      ? view.verification.computedDigest
      : null;
  const announcement = loading
    ? "Checking the registry and recomputing the evidence digest."
    : verdict
      ? `${verdict.label}. ${verdict.message}`
      : "";

  return (
    <div className="flex flex-col gap-4">
      <form
        aria-label="Registry evidence verification"
        className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-white/4 p-4"
        onSubmit={verify}
      >
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
          <div className="flex flex-col gap-2">
            <label htmlFor="registry-evidence-asset-key" className="text-sm font-medium">
              Asset key
            </label>
            <input
              id="registry-evidence-asset-key"
              type="text"
              value={assetKey}
              onChange={(event) => setAssetKey(event.target.value)}
              disabled={loading}
              maxLength={180}
              autoComplete="off"
              spellCheck={false}
              aria-describedby="registry-evidence-asset-key-hint"
              placeholder="CODE:ISSUER or C…"
              className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 font-mono text-sm disabled:opacity-50"
            />
            <p id="registry-evidence-asset-key-hint" className="text-xs text-muted">
              Leave empty to use the asset key and network named in the bundle.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="registry-evidence-network" className="text-sm font-medium">
              Network
            </label>
            <select
              id="registry-evidence-network"
              value={network}
              onChange={(event) => setNetwork(event.target.value as Network)}
              disabled={loading}
              className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm disabled:opacity-50"
            >
              <option value="stellar-testnet">Testnet</option>
              <option value="stellar-pubnet">Pubnet</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="registry-evidence-bundle" className="text-sm font-medium">
            Evidence bundle (JSON)
          </label>
          <textarea
            id="registry-evidence-bundle"
            value={bundleText}
            onChange={(event) => setBundleText(event.target.value)}
            disabled={loading}
            rows={8}
            spellCheck={false}
            aria-describedby="registry-evidence-bundle-hint"
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 font-mono text-xs disabled:opacity-50"
          />
          <p id="registry-evidence-bundle-hint" className="text-xs text-muted">
            Paste the bundle downloaded when the result was published. Key order and whitespace do not matter: the
            bundle is canonicalised before hashing. Leave empty to only look up the on-chain digest.
          </p>
          <label htmlFor="registry-evidence-file" className="text-sm font-medium">
            Or load a bundle file
          </label>
          <input
            id="registry-evidence-file"
            type="file"
            accept="application/json,.json"
            onChange={(event) => void loadFile(event)}
            disabled={loading}
            className="text-sm file:mr-3 file:rounded-full file:border file:border-white/15 file:bg-white/5 file:px-3 file:py-1.5 file:text-sm file:text-inherit"
          />
          <LiveRegion message={fileNotice} visible className="text-xs text-muted" />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-11 w-fit items-center rounded-full border border-[#d9a441]/35 bg-[#d9a441]/10 px-4 py-2 text-sm font-semibold text-[#f2c86d] disabled:opacity-50"
        >
          {loading ? "Verifying…" : "Verify evidence"}
        </button>
        <p data-testid="registry-evidence-idle" className="text-sm text-muted">
          Read-only. The bundle stays in your browser; only the asset key and network are sent to look up the digest.
        </p>
      </form>

      <LiveRegion message={announcement} />

      {view.status === "error" ? (
        <p role="alert" className="rounded-2xl border border-red-300/25 bg-red-400/8 p-4 text-sm text-red-100">
          {view.message}
        </p>
      ) : null}

      {view.status === "ready" && verdict ? (
        <section
          aria-labelledby="registry-evidence-result-heading"
          data-testid="registry-evidence-result"
          data-verdict={verdict.kind}
          className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-white/4 p-4"
        >
          <h2 id="registry-evidence-result-heading" className="text-lg font-semibold">
            Verification result
          </h2>
          <div className="flex flex-col gap-2">
            <div>
              <StatusBadge tone={verdict.tone}>{verdict.label}</StatusBadge>
            </div>
            <p className="text-sm">{verdict.message}</p>
          </div>
          <dl className="grid gap-2">
            <DigestRow label="On-chain evidence digest (SHA-256)" value={view.report.evidence?.digest} />
            <DigestRow label="Digest recomputed from your bundle (SHA-256)" value={computedDigest} />
            <DigestRow label="On-chain report hash" value={view.report.record?.reportHash} />
            <DigestRow
              label="Record version"
              value={view.report.record?.version != null ? String(view.report.record.version) : null}
            />
            <DigestRow label="Registry contract" value={view.report.contractId} />
            <DigestRow label="Registry asset id" value={view.report.assetId} />
          </dl>
        </section>
      ) : null}
    </div>
  );
}
