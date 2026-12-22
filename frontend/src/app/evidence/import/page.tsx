"use client";

import { useState } from "react";
import { parseTokenEvidence, type TokenEvidenceBundle } from "@/lib/tokenEvidenceBundle";

export default function EvidenceImportPage() {
  const [bundle, setBundle] = useState<TokenEvidenceBundle>();
  const [hash, setHash] = useState("");
  const [error, setError] = useState("");
  async function open(file?: File) {
    setError(""); setBundle(undefined); setHash("");
    if (!file) return;
    try {
      if (file.size > 5_000_000) throw new Error("Evidence file exceeds 5 MB.");
      const parsed = await parseTokenEvidence(JSON.parse(await file.text()));
      setBundle(parsed.bundle); setHash(parsed.hash);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to read evidence."); }
  }
  const report = bundle?.scan;
  return <main className="mx-auto max-w-4xl space-y-6 p-8 text-white print:text-black">
    <h1 className="text-3xl font-semibold">Offline token evidence</h1>
    <p>This viewer reads a local JSON file. It does not request the report from a server.</p>
    <input type="file" accept="application/json,.json" aria-label="Evidence JSON" onChange={event => void open(event.target.files?.[0])} />
    {error && <p role="alert" className="text-red-300">{error}</p>}
    {report && bundle && <article className="space-y-5 print:text-black">
      <header><h2 className="text-2xl font-semibold">{report.symbol} · {report.chain}</h2>
        <p className="break-all">{report.tokenAddress}</p><p>Scanned {report.scannedAt} · Exported {bundle.exportedAt}</p>
        <p className="break-all font-mono text-xs">Verified SHA-256 {hash}</p></header>
      <section><h3 className="font-semibold">Risk report</h3><p>{report.summary}</p>
        <p>Risk {report.riskReport?.buyRisk ?? report.overallRiskScore} · Verdict {report.riskReport?.verdict ?? report.verdict}</p>
        <ul>{(report.riskReport?.topReasons ?? report.reasons).map((reason, i) => <li key={i}>{reason}</li>)}</ul></section>
      <section><h3 className="font-semibold">Workbench results</h3>
        <ul>{report.riskBreakdown.map((item, i) => <li key={i}>{JSON.stringify(item)}</li>)}</ul>
        <ul>{report.analysisChecks?.map((item, i) => <li key={i}>{item.label} · {item.status} · {item.reason}</li>)}</ul></section>
      <section><h3 className="font-semibold">Sources</h3><ul>{report.sources.map((source, i) =>
        <li key={i}>{JSON.stringify(source)}</li>)}</ul></section>
      {bundle.workbenches?.map((workbench, index) => (
        <section key={index}>
          <h3 className="font-semibold">{workbench.workbench}</h3>
          <p>Captured {workbench.capturedAt}</p>
          <pre className="overflow-x-auto whitespace-pre-wrap break-words text-xs">{JSON.stringify({ input: workbench.input, result: workbench.result }, null, 2)}</pre>
        </section>
      ))}
      {report.riskReport && <section><h3 className="font-semibold">Complete risk report</h3>
        <pre className="overflow-x-auto whitespace-pre-wrap break-words text-xs">{JSON.stringify(report.riskReport, null, 2)}</pre></section>}
      <button type="button" onClick={() => window.print()} className="rounded border px-4 py-2 print:hidden">Print or save as PDF</button>
    </article>}
  </main>;
}
