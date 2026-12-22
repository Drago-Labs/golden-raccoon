import type {
  ComparisonSide,
  DifferenceKind,
  EvidenceDelta,
  EvidenceGroup,
  EvidenceValue,
  SideReport,
} from "@/server/research/token-comparison/schema";

export const GROUP_LABEL: Record<EvidenceGroup, string> = {
  risk_report: "Risk report",
  "stellar-holders": "Holder distribution",
  "issuance-ledger": "Issuance ledger",
};

/** Text label of every difference type. The label, not the colour, carries the meaning. */
export const DIFFERENCE_LABEL: Record<DifferenceKind, string> = {
  equal: "Equal",
  different: "Different",
  only_left: "Only on left",
  only_right: "Only on right",
  not_comparable: "Not comparable",
};

export const DIFFERENCE_TONE: Record<DifferenceKind, "success" | "warning" | "danger" | "neutral"> = {
  equal: "neutral",
  different: "warning",
  only_left: "warning",
  only_right: "warning",
  not_comparable: "danger",
};

const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 });

function groupDigits(integer: string): string {
  const negative = integer.startsWith("-");
  const digits = negative ? integer.slice(1) : integer;

  return `${negative ? "-" : ""}${digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
}

export function formatValue(value: EvidenceValue): string {
  if (value.type === "number") return numberFormat.format(value.value);
  if (value.type === "amount") return groupDigits(value.value);
  if (value.type === "flag") return value.value ? "Yes" : "No";

  return value.value.replaceAll("_", " ");
}

/** A whole-number age in the largest unit that keeps it readable. */
export function formatAge(seconds: number | null): string {
  if (seconds === null) return "age unknown";

  const value = Math.max(0, seconds);

  if (value < 120) return `${value} s old`;
  if (value < 7_200) return `${Math.round(value / 60)} min old`;
  if (value < 172_800) return `${Math.round(value / 3_600)} h old`;

  return `${Math.round(value / 86_400)} d old`;
}

export function formatInstant(value: string | null): string {
  if (!value) return "time not reported";

  const parsed = Date.parse(value);

  if (!Number.isFinite(parsed)) return "time not reported";

  return `${new Date(parsed).toISOString().replace("T", " ").replace(/\.\d{3}Z$/, "")} UTC`;
}

export function sideName(side: SideReport): string {
  return side.asset?.symbol ?? side.input.query;
}

export function formatDelta(delta: EvidenceDelta, unit: string | null, names: Record<ComparisonSide, string>): string {
  const magnitude = delta.absolute.replace(/^-/, "");
  const amount = /^\d+$/.test(magnitude) ? groupDigits(magnitude) : numberFormat.format(Number(magnitude));
  const relative = delta.relativePercent === null ? "" : ` (${numberFormat.format(Math.abs(delta.relativePercent))}% of the left value)`;

  return `${names[delta.higher]} is higher by ${amount}${unit ? ` ${unit}` : ""}${relative}`;
}
