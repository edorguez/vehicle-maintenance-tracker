/**
 * DESIGN.md status language: a symbol, a text label and a colour, never colour
 * alone. One table so the panel, the drawer and the 3D car cannot drift.
 */
export type StatusTone = "good" | "soon" | "alert" | "unknown";

export type StatusKey =
  | "good"
  | "due-soon"
  | "overdue"
  | "needs-repair"
  | "no-data"
  | "untracked";

export type StatusDisplay = {
  symbol: string;
  label: string;
  textClass: string;
  /** Fill for the life bar or tank gauge, in the same meaning colour. */
  barClass: string;
  tone: StatusTone;
};

export const statusDisplay: Record<StatusKey, StatusDisplay> = {
  good: {
    symbol: "●",
    label: "Good",
    textClass: "text-good",
    barClass: "bg-good",
    tone: "good",
  },
  "due-soon": {
    symbol: "▲",
    label: "Due soon",
    textClass: "text-soon",
    barClass: "bg-soon",
    tone: "soon",
  },
  overdue: {
    symbol: "■",
    label: "Overdue",
    textClass: "text-alert",
    barClass: "bg-alert",
    tone: "alert",
  },
  "needs-repair": {
    symbol: "◆",
    label: "Needs repair",
    textClass: "text-alert",
    barClass: "bg-alert",
    tone: "alert",
  },
  "no-data": {
    symbol: "○",
    label: "No data",
    textClass: "text-unknown",
    barClass: "bg-unknown",
    tone: "unknown",
  },
  untracked: {
    symbol: "—",
    label: "Untracked",
    textClass: "text-unknown",
    barClass: "bg-unknown",
    tone: "unknown",
  },
};

/** docs/api.md sends the C# enum name, and `null` for untracked components. */
const apiStatuses: Record<string, StatusKey> = {
  Good: "good",
  DueSoon: "due-soon",
  Overdue: "overdue",
  NeedsRepair: "needs-repair",
  NoData: "no-data",
};

/**
 * An unrecognised value is shown as "No data": a status this build does not
 * know yet must not break the panel or claim the component is healthy.
 */
export function statusKeyFromApi(status: string | null): StatusKey {
  return status === null ? "untracked" : (apiStatuses[status] ?? "no-data");
}

export function displayForStatus(status: string | null): StatusDisplay {
  return statusDisplay[statusKeyFromApi(status)];
}
