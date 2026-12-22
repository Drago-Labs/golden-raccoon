"use client";

import { useState, type FormEvent } from "react";
import { workbenches, workbenchStates, type WorkbenchState } from "@/server/operations/workbenches/catalog";

type Change = { revision: string; workbench: string; state: WorkbenchState; reason: string; changed_at: string };
type Audit = { latest: Change[]; recent: Change[] };

export function WorkbenchControls() {
  const [token, setToken] = useState("");
  const [workbench, selectWorkbench] = useState<string>(workbenches[0]);
  const [state, setState] = useState<WorkbenchState>("enabled");
  const [reason, setReason] = useState("");
  const [audit, setAudit] = useState<Audit>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh(update: boolean) {
    setBusy(true);
    setError("");
    const headers = { "x-operator-token": token, "Content-Type": "application/json" };
    try {
      if (update) {
        const result = await fetch("/api/ops/workbenches", {
          method: "POST",
          headers,
          body: JSON.stringify({ workbench, state, reason }),
        });
        if (!result.ok) throw new Error((await result.json()).error);
        setReason("");
      }
      const result = await fetch("/api/ops/workbenches", { headers, cache: "no-store" });
      const data = await result.json();
      if (!result.ok) throw new Error(data.error);
      setAudit(data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Workbench update failed.");
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void refresh(true);
  }

  function currentStatus(key: string) {
    return audit?.latest.find(change => change.workbench === key)?.state ?? "enabled";
  }

  return (
    <section className="mt-8 space-y-4 rounded-lg border border-white/15 p-5">
      <h2 className="text-lg font-semibold">Workbench controls</h2>
      <label className="block">
        Operator token
        <input className="ml-2 rounded border px-2 py-1" type="password" autoComplete="off" value={token} onChange={event => {
          setToken(event.target.value);
          setAudit(undefined);
        }} />
      </label>
      <button type="button" className="rounded border px-3 py-1" disabled={!token || busy} onClick={() => void refresh(false)}>Load workbench status</button>
      {error && <p role="alert">{error}</p>}
      {audit && (
        <>
          <form className="flex flex-wrap items-end gap-3" onSubmit={submit}>
            <label>Workbench
              <select className="block" value={workbench} onChange={event => {
                selectWorkbench(event.target.value);
                setState(currentStatus(event.target.value));
              }}>
                {workbenches.map(key => <option key={key} value={key}>{key} ({currentStatus(key)})</option>)}
              </select>
            </label>
            <label>New state
              <select className="block" value={state} onChange={event => setState(event.target.value as WorkbenchState)}>
                {workbenchStates.map(value => <option key={value}>{value}</option>)}
              </select>
            </label>
            <label>Reason <input className="block rounded border px-2 py-1" required maxLength={250} value={reason} onChange={event => setReason(event.target.value)} /></label>
            <button className="rounded border px-3 py-1" disabled={busy || !reason.trim()}>Save change</button>
          </form>
          <h3 className="font-semibold">Recent changes</h3>
          {audit.recent.length ? <ol className="space-y-1">
            {audit.recent.map(change => (
              <li key={change.revision}>
                <time dateTime={change.changed_at}>{new Date(change.changed_at).toLocaleString()}</time>
                {" · "}{change.workbench} → {change.state} · {change.reason}
              </li>
            ))}
          </ol> : <p>No changes recorded.</p>}
        </>
      )}
    </section>
  );
}
