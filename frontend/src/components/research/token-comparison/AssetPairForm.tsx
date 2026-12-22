"use client";

import { useId, useState, type FormEvent } from "react";
import { scanNetworks } from "@/lib/scanNetworks";
import { TOKEN_COMPARISON_LIMITS } from "@/server/research/token-comparison/limits";
import type { WorkbenchId } from "@/server/research/token-comparison/schema";
import { SELECTABLE_WORKBENCHES } from "@/server/research/token-comparison/workbenchCatalog";

export type PairRequest = {
  left: { query: string; chain?: string };
  right: { query: string; chain?: string };
  workbenches: WorkbenchId[];
  maxDataAgeSeconds: number;
};

export type PairInitial = {
  left?: string;
  right?: string;
  leftChain?: string;
  rightChain?: string;
  workbenches?: WorkbenchId[];
};

const DATA_AGE_OPTIONS = [
  { seconds: 300, label: "5 minutes" },
  { seconds: TOKEN_COMPARISON_LIMITS.defaultMaxDataAgeSeconds, label: "15 minutes" },
  { seconds: 3_600, label: "1 hour" },
  { seconds: 86_400, label: "24 hours" },
];

const inputClass = "mt-1 w-full rounded-lg border border-white/15 bg-transparent px-3 py-2 font-mono text-sm disabled:opacity-50";
const selectClass = "mt-1 w-full rounded-lg border border-white/15 bg-transparent px-3 py-2 text-sm disabled:opacity-50";

function AssetFields({
  legend,
  query,
  chain,
  disabled,
  onQuery,
  onChain,
}: {
  legend: string;
  query: string;
  chain: string;
  disabled: boolean;
  onQuery: (value: string) => void;
  onChain: (value: string) => void;
}) {
  const queryId = useId();
  const chainId = useId();

  return (
    <fieldset className="rounded-xl border border-white/10 p-3">
      <legend className="px-1 text-xs font-semibold">{legend}</legend>
      <label htmlFor={queryId} className="block text-xs text-subtle">
        {legend} identifier
      </label>
      <input
        id={queryId}
        value={query}
        onChange={(event) => onQuery(event.target.value)}
        disabled={disabled}
        maxLength={TOKEN_COMPARISON_LIMITS.maxQueryLength}
        placeholder="CODE:ISSUER, XLM, 0x… or a DexScreener URL"
        autoComplete="off"
        spellCheck={false}
        className={inputClass}
      />
      <label htmlFor={chainId} className="mt-3 block text-xs text-subtle">
        {legend} network
      </label>
      <select id={chainId} value={chain} onChange={(event) => onChain(event.target.value)} disabled={disabled} className={selectClass}>
        <option value="">Detect from the identifier</option>
        {scanNetworks.map((network) => (
          <option key={network.id} value={network.id}>
            {network.name}
          </option>
        ))}
      </select>
    </fieldset>
  );
}

/** Two asset inputs, the workbench selection, and the maximum data age of the shared window. */
export function AssetPairForm({
  initial,
  busy,
  onCompare,
}: {
  initial?: PairInitial;
  busy: boolean;
  onCompare: (request: PairRequest) => void;
}) {
  const errorId = useId();
  const ageId = useId();
  const [left, setLeft] = useState(initial?.left ?? "");
  const [right, setRight] = useState(initial?.right ?? "");
  const [leftChain, setLeftChain] = useState(initial?.leftChain ?? "");
  const [rightChain, setRightChain] = useState(initial?.rightChain ?? "");
  const [workbenches, setWorkbenches] = useState<WorkbenchId[]>(initial?.workbenches ?? []);
  const [maxDataAgeSeconds, setMaxDataAgeSeconds] = useState<number>(TOKEN_COMPARISON_LIMITS.defaultMaxDataAgeSeconds);
  const [error, setError] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const leftQuery = left.trim();
    const rightQuery = right.trim();

    if (!leftQuery || !rightQuery) {
      setError("Enter an asset on both sides.");
      return;
    }

    if (leftQuery === rightQuery && leftChain === rightChain) {
      setError("Choose two different assets.");
      return;
    }

    setError(null);
    onCompare({
      left: { query: leftQuery, ...(leftChain ? { chain: leftChain } : {}) },
      right: { query: rightQuery, ...(rightChain ? { chain: rightChain } : {}) },
      workbenches,
      maxDataAgeSeconds,
    });
  }

  function toggle(id: WorkbenchId, checked: boolean) {
    setWorkbenches((current) => (checked ? [...new Set([...current, id])] : current.filter((entry) => entry !== id)));
  }

  return (
    <form onSubmit={submit} className="space-y-4" aria-describedby={error ? errorId : undefined}>
      <div className="grid gap-4 md:grid-cols-2">
        <AssetFields legend="Left asset" query={left} chain={leftChain} disabled={busy} onQuery={setLeft} onChain={setLeftChain} />
        <AssetFields legend="Right asset" query={right} chain={rightChain} disabled={busy} onQuery={setRight} onChain={setRightChain} />
      </div>

      <fieldset className="rounded-xl border border-white/10 p-3">
        <legend className="px-1 text-xs font-semibold">Workbenches to run for both assets</legend>
        <p className="text-xs text-subtle">The risk report always runs. Workbenches are optional and run for both sides or not at all.</p>
        <ul className="mt-2 space-y-2">
          {SELECTABLE_WORKBENCHES.map((workbench) => (
            <li key={workbench.id}>
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={workbenches.includes(workbench.id)}
                  onChange={(event) => toggle(workbench.id, event.target.checked)}
                  disabled={busy}
                  className="mt-0.5 h-4 w-4"
                />
                <span>
                  {workbench.label}
                  <span className="block text-xs text-subtle">{workbench.description}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <div className="max-w-xs">
        <label htmlFor={ageId} className="block text-xs text-subtle">
          Maximum data age in the shared window
        </label>
        <select
          id={ageId}
          value={maxDataAgeSeconds}
          onChange={(event) => setMaxDataAgeSeconds(Number(event.target.value))}
          disabled={busy}
          className={selectClass}
        >
          {DATA_AGE_OPTIONS.map((option) => (
            <option key={option.seconds} value={option.seconds}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      {error ? (
        <p id={errorId} role="alert" className="text-xs text-red-200">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={busy}
        className="inline-flex h-11 items-center rounded-full border border-[var(--color-border-strong)] px-5 text-sm font-semibold transition hover:bg-white/5 disabled:opacity-50"
      >
        {busy ? "Comparing…" : "Compare assets"}
      </button>
      <p className="text-xs text-subtle">
        One data window is fixed when you compare, and both assets are read against it. Nothing is stored unless you save
        the comparison.
      </p>
    </form>
  );
}
