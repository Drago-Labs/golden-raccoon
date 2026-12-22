"use client";

import Link from "next/link";
import { useState } from "react";
import type { TokenComparisonReport } from "@/server/research/token-comparison/schema";
import type { RiskSnapshotCreateResponse } from "@/server/types";

/**
 * Saves the comparison on screen as a saved report and shows its permalink.
 *
 * The permalink, the download and the revocation are the existing saved-report
 * ones. What is saved is this comparison with its window, not a recipe for
 * running it again.
 */
export function SaveComparison({ comparison, endpoint }: { comparison: TokenComparisonReport; endpoint?: string }) {
  const [created, setCreated] = useState<RiskSnapshotCreateResponse | null>(null);
  const [busy, setBusy] = useState<"save" | "revoke" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy("save");
    setError(null);
    setMessage(null);

    try {
      const response = await fetch(endpoint ?? "/api/insights/token-comparison/snapshots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ comparison }),
      });
      const body = (await response.json()) as RiskSnapshotCreateResponse & { error?: string };

      if (!response.ok) throw new Error(typeof body.error === "string" ? body.error : "The comparison could not be saved.");

      setCreated(body);
      setMessage("Comparison saved. Keep the revocation token: it is shown only now.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The comparison could not be saved.");
    } finally {
      setBusy(null);
    }
  }

  async function copy(value: string, done: string) {
    try {
      await navigator.clipboard.writeText(value);
      setMessage(done);
    } catch {
      setError("Copying failed. Select the text and copy it manually.");
    }
  }

  async function revoke() {
    if (!created) return;

    setBusy("revoke");
    setError(null);
    setMessage(null);

    try {
      const response = await fetch(`/api/snapshots/${created.id}/revoke`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revocationToken: created.revocationToken }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;

        throw new Error(body?.error ?? "The comparison could not be revoked.");
      }

      setCreated(null);
      setMessage("Comparison revoked. Its permalink now fails closed.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The comparison could not be revoked.");
    } finally {
      setBusy(null);
    }
  }

  const buttonClass =
    "inline-flex h-11 items-center rounded-full border border-white/15 px-5 text-sm font-semibold transition hover:bg-white/5 disabled:opacity-50";

  return (
    <section aria-labelledby="token-comparison-save-heading" className="rounded-xl border border-white/10 p-4">
      <h2 id="token-comparison-save-heading" className="text-sm font-semibold">
        Share this comparison
      </h2>
      <p className="mt-1 text-xs text-subtle">
        Saving stores this comparison and its data window as a saved report. The link shows the stored comparison; it is
        not re-run when opened. No wallet, strategy or plan data is part of a comparison.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {!created ? (
          <button type="button" onClick={() => void save()} disabled={busy !== null} className={buttonClass}>
            {busy === "save" ? "Saving…" : "Save and get a permalink"}
          </button>
        ) : (
          <>
            <Link href={created.shareUrl} className="text-sm underline underline-offset-2" data-testid="comparison-permalink">
              {created.shareUrl}
            </Link>
            <button
              type="button"
              className={buttonClass}
              onClick={() => void copy(new URL(created.shareUrl, window.location.origin).toString(), "Share link copied.")}
            >
              Copy share link
            </button>
            <button
              type="button"
              className={buttonClass}
              onClick={() => void copy(created.revocationToken, "Revocation token copied. Store it securely.")}
            >
              Copy revoke token
            </button>
            <button type="button" className={buttonClass} onClick={() => void revoke()} disabled={busy !== null}>
              {busy === "revoke" ? "Revoking…" : "Revoke"}
            </button>
          </>
        )}
      </div>
      {created ? <p className="mt-3 break-all text-xs text-subtle">Hash: {created.hash}</p> : null}
      <div aria-live="polite" className="mt-2 text-sm">
        {error ? <span className="text-red-200">{error}</span> : message}
      </div>
    </section>
  );
}
