"use client";

import { useState } from "react";
import type { TokenScanResult } from "@/server/types";
import { createTokenEvidenceBundle, hashTokenEvidence } from "@/lib/tokenEvidenceBundle";
import { downloadEvidence, maxEvidenceBytes, parseWorkbenchEvidence, type WorkbenchEvidence } from "@/lib/workbenchEvidence";

export function TokenEvidenceExport({ scan }: { scan: TokenScanResult }) {
  const [hash, setHash] = useState("");
  const [workbenches, setWorkbenches] = useState<WorkbenchEvidence[]>([]);
  const [error, setError] = useState("");

  async function attach(files: File[]) {
    setHash("");
    setError("");
    setWorkbenches([]);
    try {
      if (files.length > 10 || files.reduce((bytes, file) => bytes + file.size, 0) > maxEvidenceBytes) {
        throw new Error("Select up to 10 workbench files with a combined size under 5 MB.");
      }
      setWorkbenches(await Promise.all(files.map(async file => parseWorkbenchEvidence(JSON.parse(await file.text())))));
    } catch {
      setError("Choose up to 10 valid workbench result files totaling less than 5 MB.");
    }
  }

  async function save() {
    setError("");
    try {
      const bundle = createTokenEvidenceBundle(scan, new Date().toISOString(), workbenches);
      const nextHash = await hashTokenEvidence(bundle);
      downloadEvidence({ bundle, hash: nextHash }, `token-evidence-${bundle.scan.symbol}-${bundle.scan.scannedAt.slice(0, 10)}.json`);
      setHash(nextHash);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not download the evidence bundle.");
    }
  }

  return (
    <div className="mt-4 space-y-2 text-sm">
      <label className="block">
        Attach workbench results
        <input type="file" className="block" multiple accept=".json,application/json" onChange={event => void attach(Array.from(event.target.files ?? []))} />
      </label>
      {!!workbenches.length && <ul>
        {workbenches.map((entry, index) => <li key={index}>{entry.workbench} · {entry.capturedAt}</li>)}
      </ul>}
      <button type="button" onClick={() => void save()} className="rounded-full border border-white/20 px-4 py-2">
        Download full token evidence
      </button>
      {hash && <p className="break-all font-mono text-xs">SHA-256 {hash}</p>}
      {error && <p role="alert">{error}</p>}
      <a href="/evidence/import" className="block underline">Open a saved report offline</a>
    </div>
  );
}
