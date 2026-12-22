import type { ReactNode } from "react";

/**
 * The three standing states of a research workbench. They own the markup and
 * the live-region roles; every word they show is supplied by the caller from
 * its own catalogue, so none of them carries a string of its own.
 */

/** Nothing to show: no input was loaded, or a section of a report is empty. */
export function WorkbenchEmpty({
  children,
  compact = false,
  spaced = false,
}: {
  children: ReactNode;
  /** The smaller variant used inside a panel. */
  compact?: boolean;
  /** Adds the top margin used when the state follows a section heading. */
  spaced?: boolean;
}) {
  return (
    <p
      className={`${spaced ? "mt-3 " : ""}rounded-xl border border-dashed border-white/15 px-4 ${
        compact ? "py-4 text-xs" : "py-6 text-sm"
      } text-subtle`}
    >
      {children}
    </p>
  );
}

/** A request is in flight. Announced politely to assistive technology. */
export function WorkbenchLoading({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="rounded-xl border border-white/10 px-4 py-6 text-sm text-subtle">
      {children}
    </p>
  );
}

/**
 * A request failed. `message` and `code` come from the API response and are
 * shown as returned; only `title` is translated.
 */
export function WorkbenchError({ title, message, code }: { title: string; message: string; code: string }) {
  return (
    <div role="alert" className="rounded-xl border border-red-300/35 bg-red-400/8 px-4 py-4 text-sm text-red-200">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-xs">{message}</p>
      <p className="mt-1 font-mono text-[11px] opacity-80">{code}</p>
    </div>
  );
}
