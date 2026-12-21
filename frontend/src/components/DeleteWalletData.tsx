"use client";

import { useState } from "react";
import { useWalletSession } from "@/hooks/useWalletSession";

type DeletionResult = {
  ok: boolean;
  residueCheckPassed?: boolean;
  partialFailure?: boolean;
  deletedAt?: string;
  error?: string;
  receipt?: unknown;
};

export function DeleteWalletData() {
  const { address, family, isConnected } = useWalletSession();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<DeletionResult>();
  const [error, setError] = useState("");

  async function remove() {
    if (!address || !family || busy) return;
    if (!window.confirm(`Permanently delete wallet-linked records for ${address}? This cannot be undone.`)) return;
    setBusy(true); setError(""); setResult(undefined);
    try {
      const response = await fetch("/api/wallet-privacy/delete", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ walletAddress: address, chainFamily: family }),
      });
      const body = await response.json() as DeletionResult;
      if (!response.ok || !body.ok || !body.residueCheckPassed || body.partialFailure) {
        throw new Error(body.error ?? "Deletion was incomplete. Review the receipt and retry.");
      }
      setResult(body);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Deletion failed.");
    } finally { setBusy(false); }
  }

  function downloadReceipt() {
    if (!result?.receipt) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(result.receipt, null, 2)], { type: "application/json" }));
    const link = document.createElement("a"); link.href = url; link.download = "wallet-erasure-receipt.json"; link.click();
    URL.revokeObjectURL(url);
  }

  return <section className="glass-panel rounded-lg p-6" aria-labelledby="delete-wallet-data">
    <h2 id="delete-wallet-data" className="text-xl font-semibold">Delete my wallet data</h2>
    <p className="mt-2 text-sm text-white/60">The connected wallet must have a signed wallet session. Deletion covers its linked records and returns a verifiable receipt.</p>
    <button type="button" disabled={!isConnected || !address || busy} onClick={() => void remove()}
      className="mt-4 rounded-full border border-red-300/40 px-4 py-2 text-sm text-red-200 disabled:opacity-50">
      {busy ? "Deleting…" : "Delete my data"}
    </button>
    {!isConnected && <p className="mt-2 text-sm">Connect your wallet to continue.</p>}
    {error && <p role="alert" className="mt-2 text-sm text-red-200">{error}</p>}
    {result?.ok && <div role="status" className="mt-2 text-sm text-emerald-200">
      Deletion completed {result.deletedAt}. No wallet-linked residue was found.
      <button type="button" onClick={downloadReceipt} className="ml-3 underline">Download receipt</button>
    </div>}
  </section>;
}
