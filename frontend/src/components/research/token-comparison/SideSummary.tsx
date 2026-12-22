import { StatusBadge } from "@/components/a11y/StatusBadge";
import type { GroupOutcome, SideDataAge, SideReport } from "@/server/research/token-comparison/schema";
import { GROUP_LABEL, formatAge, formatInstant, sideName } from "./format";

const STATUS_LABEL: Record<GroupOutcome["status"], string> = {
  ok: "Read",
  unavailable: "Unavailable",
  skipped: "Not run",
};

const STATUS_TONE: Record<GroupOutcome["status"], "success" | "danger" | "neutral"> = {
  ok: "success",
  unavailable: "danger",
  skipped: "neutral",
};

function describeAge(age: SideDataAge): string {
  if (age.stampedItems === 0) return "No evidence with an observation time was returned.";

  if (age.oldestAgeSeconds === age.newestAgeSeconds) return `All evidence ${formatAge(age.newestAgeSeconds)} when compared.`;

  return `Newest evidence ${formatAge(age.newestAgeSeconds)}, oldest ${formatAge(age.oldestAgeSeconds)} when compared.`;
}

/**
 * One side of the comparison: what was asked for, what it resolved to, how old
 * its evidence was, and what could not be read. Each side reports its own
 * failures, so one side failing never blanks the other.
 */
export function SideSummary({ side, age, title }: { side: SideReport; age: SideDataAge; title: string }) {
  const headingId = `token-comparison-${side.side}-heading`;

  return (
    <section aria-labelledby={headingId} className="rounded-xl border border-white/10 p-4" data-testid={`side-${side.side}`}>
      <h3 id={headingId} className="text-sm font-semibold">
        {title}: {sideName(side)}
      </h3>
      <p className="mt-1 break-all font-mono text-[11px] text-subtle">
        {side.asset ? side.asset.identityKey : `Unresolved input: ${side.input.query}`}
      </p>

      <dl className="mt-3 space-y-2 text-xs">
        <div data-testid={`data-age-${side.side}`}>
          <dt className="text-subtle">Data age</dt>
          <dd>{describeAge(age)}</dd>
        </div>
        {age.stampedItems > 0 ? (
          <div>
            <dt className="text-subtle">Evidence observed</dt>
            <dd className="tabular-nums">
              {formatInstant(age.oldestObservedAt)} to {formatInstant(age.newestObservedAt)}
            </dd>
          </div>
        ) : null}
        {age.outsideWindow > 0 ? (
          <div>
            <dt className="text-subtle">Outside the shared window</dt>
            <dd>
              {age.outsideWindow} item{age.outsideWindow === 1 ? "" : "s"} — marked not comparable below.
            </dd>
          </div>
        ) : null}
      </dl>

      <ul className="mt-3 space-y-2 text-xs">
        {side.groups.map((group) => (
          <li key={group.group}>
            <span className="mr-2 font-medium">{GROUP_LABEL[group.group]}</span>
            <StatusBadge tone={STATUS_TONE[group.status]}>{STATUS_LABEL[group.status]}</StatusBadge>
            {group.status !== "ok" ? (
              <span className="mt-1 block text-subtle">
                {group.detail ?? "No detail was reported."}
              </span>
            ) : null}
          </li>
        ))}
      </ul>

      {side.topReasons.length > 0 ? (
        <div className="mt-3">
          <h4 className="text-xs font-semibold">Top reasons of this risk report</h4>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-muted">
            {side.topReasons.map((reason, index) => (
              <li key={`${index}:${reason}`}>{reason}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
