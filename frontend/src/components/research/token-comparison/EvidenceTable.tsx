import { StatusBadge } from "@/components/a11y/StatusBadge";
import {
  EVIDENCE_GROUPS,
  type ComparisonSide,
  type DifferenceKind,
  type EvidenceCell,
  type EvidenceRow,
} from "@/server/research/token-comparison/schema";
import { DIFFERENCE_LABEL, DIFFERENCE_TONE, GROUP_LABEL, formatAge, formatDelta, formatInstant, formatValue } from "./format";

/**
 * A row that differs is marked three ways that do not depend on colour: the
 * text label in the last column, the icon inside it, and a thick left border.
 */
const ROW_EMPHASIS: Record<DifferenceKind, string> = {
  equal: "border-l-4 border-l-transparent",
  different: "border-l-4 border-l-[#d9a441] bg-[#d9a441]/5",
  only_left: "border-l-4 border-l-[#d9a441] bg-[#d9a441]/5",
  only_right: "border-l-4 border-l-[#d9a441] bg-[#d9a441]/5",
  not_comparable: "border-l-4 border-l-red-300 border-dashed bg-red-400/5",
};

function Cell({ cell, unit }: { cell: EvidenceCell | null; unit: string | null }) {
  if (!cell) return <span className="text-subtle">Not reported</span>;

  return (
    <>
      <span className="tabular-nums">
        {formatValue(cell.value)}
        {unit ? <span className="text-subtle"> {unit}</span> : null}
      </span>
      <span className="mt-1 block text-[11px] text-subtle">
        {formatInstant(cell.observedAt)} · {formatAge(cell.ageSeconds)}
      </span>
      {!cell.inWindow ? <span className="mt-1 block text-[11px] font-semibold">Outside the shared window</span> : null}
    </>
  );
}

/**
 * The aligned evidence table: one row per evidence item, both values side by
 * side with their own observation time, and a typed difference.
 *
 * It is a real table — a caption, column headers, a row header per item, and a
 * header row per group — so a screen reader announces which asset and which
 * item a value belongs to.
 */
export function EvidenceTable({
  rows,
  names,
  windowSummary,
  showEqual,
}: {
  rows: EvidenceRow[];
  names: Record<ComparisonSide, string>;
  /** Short statement of the shared window, repeated in the table caption. */
  windowSummary: string;
  showEqual: boolean;
}) {
  const visible = showEqual ? rows : rows.filter((row) => row.difference !== "equal");

  if (rows.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-white/15 px-4 py-6 text-sm text-subtle" data-testid="evidence-empty">
        Neither side returned evidence for the shared window, so there is nothing to compare.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[44rem] border-collapse text-left text-sm" data-testid="evidence-table">
        <caption className="pb-2 text-left text-xs text-subtle">
          Aligned evidence for {names.left} (left) and {names.right} (right). {windowSummary}
        </caption>
        <thead>
          <tr className="border-b border-white/10 text-xs uppercase tracking-wide text-subtle">
            <th scope="col" className="py-2 pl-3 pr-3">Evidence</th>
            <th scope="col" className="py-2 pr-3">Left · {names.left}</th>
            <th scope="col" className="py-2 pr-3">Right · {names.right}</th>
            <th scope="col" className="py-2 pr-3">Difference</th>
          </tr>
        </thead>
        {EVIDENCE_GROUPS.map((group) => {
          const groupRows = visible.filter((row) => row.group === group);

          if (groupRows.length === 0) return null;

          return (
            <tbody key={group}>
              <tr className="border-b border-white/10">
                <th scope="colgroup" colSpan={4} className="py-2 pl-3 pr-3 text-xs font-semibold uppercase tracking-wide">
                  {GROUP_LABEL[group]}
                </th>
              </tr>
              {groupRows.map((row) => (
                <tr
                  key={row.key}
                  className={`border-b border-white/5 align-top ${ROW_EMPHASIS[row.difference]}`}
                  data-difference={row.difference}
                  data-testid={`row-${row.key}`}
                >
                  <th scope="row" className="py-2 pl-3 pr-3 font-medium">
                    {row.label}
                  </th>
                  <td className="py-2 pr-3">
                    <Cell cell={row.left} unit={row.unit} />
                  </td>
                  <td className="py-2 pr-3">
                    <Cell cell={row.right} unit={row.unit} />
                  </td>
                  <td className="py-2 pr-3 text-xs">
                    <StatusBadge tone={DIFFERENCE_TONE[row.difference]}>{DIFFERENCE_LABEL[row.difference]}</StatusBadge>
                    {row.delta ? <span className="mt-1 block">{formatDelta(row.delta, row.unit, names)}</span> : null}
                    {row.reason ? <span className="mt-1 block text-subtle">{row.reason}</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          );
        })}
      </table>
      {visible.length === 0 ? (
        <p className="mt-3 text-xs text-subtle" data-testid="evidence-all-equal">
          Every row is equal. Turn on “Show equal rows” to see them.
        </p>
      ) : null}
    </div>
  );
}
