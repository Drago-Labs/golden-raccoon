"use client";

import Link from "next/link";
import { useState } from "react";
import {
  scheduledWorkbenches,
  type ResearchMetric, type ResearchRun, type ScheduledWorkbench,
} from "@/server/research/scheduled-watchlist/model";

const researchLabels: Record<ScheduledWorkbench, string> = {
  "stellar-holders": "Holder distribution",
  "issuance-ledger": "Issuance ledger",
};

function formatResearchMetric(metric: ResearchMetric | null) {
  if (!metric) return "—";
  return [String(metric.value), metric.unit].filter(Boolean).join(" ");
}

export function WatchlistResearch({ entryId }: { entryId: string }) {
  const [workbenches, setWorkbenches] = useState<ScheduledWorkbench[]>([]);
  const [history, setHistory] = useState<ResearchRun[]>([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const endpoint = `/api/watchlist/${encodeURIComponent(entryId)}/research`;

  async function update(method: "GET" | "PUT") {
    setBusy(true);
    setStatus("");
    try {
      const response = await fetch(endpoint, method === "GET" ? undefined : {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workbenches }),
      });
      if (!response.ok) throw new Error("Request failed");
      const result: { workbenches: ScheduledWorkbench[]; history: ResearchRun[] } = await response.json();
      setWorkbenches(result.workbenches);
      setHistory(result.history);
      setReady(true);
      if (method === "PUT") setStatus("Research schedule saved.");
    } catch {
      setStatus("Research schedule is unavailable. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="mb-3 rounded border border-slate-800 p-3"
      onToggle={(event) => { if (event.currentTarget.open && !ready && !busy) void update("GET"); }}>
      <summary className="cursor-pointer text-sm font-medium">Scheduled research</summary>
      {ready && (
        <form className="mt-2 space-y-2" onSubmit={(event) => { event.preventDefault(); void update("PUT"); }}>
          <fieldset disabled={busy} className="space-y-1 text-sm">
            <legend className="mb-1">Daily workbench checks</legend>
            {scheduledWorkbenches.map((workbench) => (
              <label key={workbench} className="flex items-center gap-2">
                <input type="checkbox" checked={workbenches.includes(workbench)}
                  onChange={(event) => setWorkbenches((current) => event.target.checked
                    ? [...current, workbench] : current.filter((selected) => selected !== workbench))} />
                {researchLabels[workbench]}
              </label>
            ))}
          </fieldset>
          <button className="rounded border border-slate-600 px-2 py-1 text-sm" type="submit" disabled={busy}>
            Save schedule
          </button>
        </form>
      )}
      <p role="status" className="mt-1 text-sm text-slate-400">{busy ? "Loading…" : status}</p>
      {ready && (history.length ? (
        <ol className="mt-3 space-y-2 text-sm">
          {history.map((run) => (
            <li key={run.scannedAt}>
              <time dateTime={run.scannedAt}>{new Date(run.scannedAt).toLocaleString()}</time>
              <ul className="ml-3 space-y-1">
                {run.checks.map((check) => (
                  <li key={check.workbench}>
                    <span className="font-medium">{researchLabels[check.workbench]}</span>
                    {check.status === "unavailable" ? <span> · Unavailable</span> : (
                      <ul className="ml-3">
                        {check.changes.length ? check.changes.map(({ key, before, after }) => (
                          <li key={key}><strong>{after?.label ?? before?.label}</strong> {formatResearchMetric(before)} → {formatResearchMetric(after)}</li>
                        )) : <li className="text-slate-400">No changes recorded</li>}
                        {Object.entries(check.metrics).map(([key, metric]) => (
                          <li key={key} className="text-slate-400">{metric.label} · {formatResearchMetric(metric)}</li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      ) : <p className="mt-2 text-sm text-slate-400">No scheduled runs yet.</p>)}
    </details>
  );
}


export function WatchlistAddForm({ wallet }: { wallet: string }) {
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = e.currentTarget;
    const formData = new FormData(form);
    const body: Record<string, string> = {
      action: "add",
      walletAddress: wallet,
      chain: formData.get("chain") as string,
      source: "manual",
    };

    const input = formData.get("input") as string;
    const chain = formData.get("chain") as string;

    // Detect asset type from input
    if (chain.startsWith("stellar")) {
      const normalized = input.trim();
      if (/^xlm$/i.test(normalized)) {
        body.assetType = "native";
        body.symbol = "XLM";
        body.assetKey = "native";
      } else if (/^[A-Za-z0-9]{1,12}:[A-Za-z0-9]{56}$/.test(normalized)) {
        const [code, issuer] = normalized.split(":");
        body.assetType = "classic";
        body.assetKey = normalized.toUpperCase();
        body.symbol = code.toUpperCase();
        body.issuer = issuer.toUpperCase();
      } else if (/^C[A-Za-z0-9]{55}$/.test(normalized)) {
        // Contract IDs starting with C can be SAC or SEP-41.
        // Default to "sac" (most common); user can override via the asset variant selector.
        const variant = formData.get("stellarVariant") as string;
        body.assetType = variant === "sep41" ? "sep41" : "sac";
        body.contractAddress = normalized.toUpperCase();
        body.assetKey = `contract:${normalized.toUpperCase()}`;
      } else {
        body.assetType = "classic";
        body.assetKey = normalized;
      }
      // Reject symbol-only Stellar inputs (e.g. just "USDC" without :ISSUER)
      if (body.assetType === "classic" && !body.issuer && !body.contractAddress && body.assetKey !== "native") {
        setError(
          "Stellar classic assets require a full CODE:ISSUER (e.g. USDC:GA5ZSE...). " +
            "Symbol-only values are not accepted.",
        );
        return;
      }
      body.network = chain;
    } else {
      const address = input.trim().toLowerCase();
      if (/^0x[a-f0-9]{40}$/.test(address)) {
        body.contractAddress = address;
        body.assetType = "contract";
      } else {
        body.contractAddress = address;
        body.assetType = "contract";
      }
    }

    // Add symbol/name if provided
    const symbol = formData.get("symbol") as string;
    const tokenName = formData.get("tokenName") as string;
    if (symbol) body.symbol = symbol;
    if (tokenName) body.tokenName = tokenName;

    try {
      const response = await fetch("/api/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (response.ok && data.entry) {
        window.location.href = `/watchlist?wallet=${encodeURIComponent(wallet)}&added=1`;
      } else {
        setError(data.error ?? "Failed to add entry.");
      }
    } catch {
      setError("Network error. Please try again.");
    }
  }

  return (
    <>
    <form className="mt-3 space-y-3" onSubmit={handleSubmit}>
      <div className="grid gap-3 md:grid-cols-[1fr_160px_160px]">
        <div>
          <label htmlFor="input" className="mb-1 block text-xs text-slate-400">
            Contract address / CODE:ISSUER / Contract ID / <span className="font-mono">native</span>
          </label>
          <input
            id="input"
            name="input"
            type="text"
            required
            placeholder="0x... or USDC:GA5ZSE... or C... or XLM"
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/30"
          />
        </div>
        <div>
          <label htmlFor="chain" className="mb-1 block text-xs text-slate-400">
            Chain / Network
          </label>
          <select
            id="chain"
            name="chain"
            required
            defaultValue="base"
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/30"
          >
            <optgroup label="EVM">
              <option value="ethereum">Ethereum</option>
              <option value="base">Base</option>
              <option value="bsc">BNB Chain</option>
              <option value="arbitrum">Arbitrum</option>
              <option value="polygon">Polygon</option>
              <option value="optimism">Optimism</option>
              <option value="avalanche">Avalanche</option>
              <option value="goat">GOAT Network</option>
              <option value="linea">Linea</option>
              <option value="scroll">Scroll</option>
              <option value="zksync">zkSync Era</option>
              <option value="berachain">Berachain</option>
              <option value="sonic">Sonic</option>
              <option value="unichain">Unichain</option>
              <option value="worldchain">World Chain</option>
              <option value="monad">Monad</option>
              <option value="plasma">Plasma</option>
            </optgroup>
            <optgroup label="Stellar">
              <option value="stellar-public">Stellar Pubnet</option>
              <option value="stellar-testnet">Stellar Testnet</option>
            </optgroup>
          </select>
        </div>
        <div className="flex flex-col justify-end">
          <button
            type="submit"
            className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20"
          >
            Add to watchlist
          </button>
        </div>
      </div>

      {/* Optional fields row */}
      <div className="grid gap-3 md:grid-cols-3">
        <div>
          <label htmlFor="symbol" className="mb-1 block text-xs text-slate-400">
            Symbol <span className="text-slate-600">(optional)</span>
          </label>
          <input
            id="symbol"
            name="symbol"
            type="text"
            placeholder="e.g. USDC"
            maxLength={32}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/30"
          />
        </div>
        <div>
          <label htmlFor="tokenName" className="mb-1 block text-xs text-slate-400">
            Token name <span className="text-slate-600">(optional)</span>
          </label>
          <input
            id="tokenName"
            name="tokenName"
            type="text"
            placeholder="e.g. USD Coin"
            maxLength={120}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/30"
          />
        </div>
        <div id="stellarVariantGroup">
          <label htmlFor="stellarVariant" className="mb-1 block text-xs text-slate-400">
            Asset variant <span className="text-slate-600">(Stellar contracts)</span>
          </label>
          <select
            id="stellarVariant"
            name="stellarVariant"
            defaultValue="sac"
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/30"
          >
            <option value="sac">SAC (default)</option>
            <option value="sep41">SEP-41</option>
          </select>
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-rose-500/20 bg-rose-500/5 px-3 py-2 text-xs text-rose-300">
          {error}
        </p>
      )}
    </form>
    <p className="mt-4 text-xs text-white/54">
      <Link href="/insights/watchlist-collections" className="underline underline-offset-2 hover:text-white">
        Organise this watchlist into collections, tags and saved views
      </Link>
    </p>
    </>
  );
}

export function WatchlistRescanButton({ entryId, wallet }: { entryId: string; wallet: string }) {
  const [scanning, setScanning] = useState(false);

  async function handleRescan() {
    if (scanning) return;
    setScanning(true);
    try {
      const response = await fetch(`/api/watchlist/${encodeURIComponent(entryId)}/rescan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ walletAddress: wallet }),
      });
      if (response.ok) {
        window.location.href = `/watchlist?wallet=${encodeURIComponent(wallet)}`;
      }
      setScanning(false);
    } catch {
      setScanning(false);
    }
  }

  return (
    <button
      onClick={handleRescan}
      disabled={scanning}
      className="flex-1 rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-1.5 text-center text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-500/15 disabled:opacity-50"
    >
      {scanning ? "Scanning…" : "Rescan"}
    </button>
  );
}

export function WatchlistRemoveButton({ entryId, wallet }: { entryId: string; wallet: string }) {
  const [removing, setRemoving] = useState(false);

  async function handleRemove() {
    if (removing) return;
    setRemoving(true);
    try {
      const response = await fetch("/api/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "remove", entryId, walletAddress: wallet }),
      });
      const data = await response.json();
      if (data.ok) {
        window.location.href = `/watchlist?wallet=${encodeURIComponent(wallet)}&removed=1`;
      }
    } catch {
      setRemoving(false);
    }
  }

  return (
    <button
      onClick={handleRemove}
      disabled={removing}
      className="rounded-lg border border-rose-500/20 bg-rose-500/5 px-3 py-1.5 text-xs font-medium text-rose-300/70 transition-colors hover:bg-rose-500/15 hover:text-rose-200 disabled:opacity-50"
    >
      {removing ? "Removing…" : "Remove"}
    </button>
  );
}

export function WatchlistExportButton({ wallet }: { wallet: string }) {
  return (
    <a
      href={`/api/watchlist/export?wallet=${encodeURIComponent(wallet)}&format=csv`}
      className="inline-flex h-10 items-center justify-center rounded-lg bg-slate-800 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-700"
      download
    >
      Export CSV
    </a>
  );
}

export function WatchlistImportForm({ wallet }: { wallet: string }) {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [dryRunResult, setDryRunResult] = useState<any>(null);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    setSuccess(null);
    setDryRunResult(null);
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    try {
      const isJson = file.name.endsWith('.json');
      const text = await file.text();
      const res = await fetch(`/api/watchlist/import?wallet=${encodeURIComponent(wallet)}&dry_run=true`, {
        method: "POST",
        headers: { "Content-Type": isJson ? "application/json" : "text/csv" },
        body: text
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to parse");
      setDryRunResult({ data: text, result: data, isJson });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleApply() {
    if (!dryRunResult) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/watchlist/import?wallet=${encodeURIComponent(wallet)}`, {
        method: "POST",
        headers: { "Content-Type": dryRunResult.isJson ? "application/json" : "text/csv" },
        body: dryRunResult.data
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Import failed");
      setSuccess(`Imported ${data.appliedCount} entries.`);
      setTimeout(() => window.location.reload(), 1500);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-6 rounded-xl border border-slate-800 bg-slate-900/50 p-6">
      <h3 className="mb-4 font-semibold text-white">Bulk Import</h3>
      <div className="space-y-4">
         <input type="file" accept=".csv,.json" onChange={handleFile} disabled={loading} className="text-sm text-slate-300" />
         
         {loading && <p className="text-sm text-blue-400">Loading...</p>}
         {error && <p className="text-sm text-rose-400">{error}</p>}
         {success && <p className="text-sm text-emerald-400">{success}</p>}

         {dryRunResult && !success && (
           <div className="rounded bg-slate-950 p-3 text-sm text-slate-300">
              <p>Valid: {dryRunResult.result.validCount}</p>
              <p>Duplicates: {dryRunResult.result.duplicateCount}</p>
              <p>Invalid: {dryRunResult.result.invalidCount}</p>
              
              {dryRunResult.result.invalidCount > 0 ? (
                <p className="mt-2 text-amber-400">Cannot apply. Fix invalid rows first.</p>
              ) : (
                <button 
                  onClick={handleApply}
                  disabled={loading}
                  className="mt-3 rounded bg-emerald-600 px-4 py-2 text-white hover:bg-emerald-500"
                >
                  Apply Import
                </button>
              )}
           </div>
         )}
      </div>
    </div>
  );
}
