"use client";

import { useState } from "react";
import type { TokenScanResult } from "@/server/types";
import { createTokenEvidenceBundle, hashTokenEvidence } from "@/lib/tokenEvidenceBundle";

export function TokenEvidenceExport({ scan }: { scan: TokenScanResult }) {
  const [hash, setHash] = useState("");
  async function save() {
    const bundle = createTokenEvidenceBundle(scan);
    const nextHash = await hashTokenEvidence(bundle);
    const blob = new Blob([JSON.stringify({ bundle, hash: nextHash }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `token-evidence-${bundle.scan.symbol}-${bundle.scan.scannedAt.slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setHash(nextHash);
  }
  return <div className="mt-4 space-y-2 text-sm">
    <button type="button" onClick={() => void save()} className="rounded-full border border-white/20 px-4 py-2">Download full token evidence</button>
    {hash && <p className="break-all font-mono text-xs">SHA-256 {hash}</p>}
    <a href="/evidence/import" className="block underline">Open a saved report offline</a>
  </div>;
}
