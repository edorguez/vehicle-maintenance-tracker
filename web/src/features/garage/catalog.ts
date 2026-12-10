/**
 * Spike fixture for Task 5. The real catalog and statuses arrive from the API
 * in Tasks 11 and 16; the keys and demo statuses match docs/domain.md today.
 */
export type HealthStatus = "good" | "due-soon" | "overdue" | "needs-repair" | "no-data";
export type ComponentGroup = "part" | "fluid" | "untracked";

type ComponentDefinition = {
  key: string;
  name: string;
  group: ComponentGroup;
  status: HealthStatus | null;
};

export const garageComponents = [
  { key: "engine", name: "Engine (tune-up)", group: "part", status: "good" },
  { key: "battery", name: "Battery", group: "part", status: "due-soon" },
  { key: "brakes", name: "Brakes", group: "part", status: "good" },
  { key: "tires", name: "Tires and wheels", group: "part", status: "overdue" },
  { key: "suspension", name: "Suspension", group: "part", status: "needs-repair" },
  { key: "steering", name: "Steering and alignment", group: "part", status: "good" },
  { key: "transmission", name: "Transmission", group: "part", status: "no-data" },
  { key: "exhaust", name: "Exhaust", group: "part", status: "good" },
  { key: "engine-oil", name: "Engine oil", group: "fluid", status: "due-soon" },
  { key: "coolant", name: "Coolant", group: "fluid", status: "good" },
  { key: "brake-fluid", name: "Brake fluid", group: "fluid", status: "overdue" },
  {
    key: "transmission-fluid",
    name: "Transmission fluid",
    group: "fluid",
    status: "good",
  },
  { key: "washer-fluid", name: "Washer fluid", group: "fluid", status: "good" },
  { key: "seats", name: "Seats", group: "untracked", status: null },
  { key: "radio", name: "Radio and audio", group: "untracked", status: null },
  { key: "body", name: "Body and glass", group: "untracked", status: null },
] as const satisfies readonly ComponentDefinition[];

export type ComponentKey = (typeof garageComponents)[number]["key"];

export const componentKeys: readonly ComponentKey[] = garageComponents.map(
  (component) => component.key,
);

export type StatusTone = "good" | "soon" | "alert" | "unknown";

export const statusDisplay: Record<
  HealthStatus | "untracked",
  { symbol: string; label: string; textClass: string }
> = {
  good: { symbol: "●", label: "Good", textClass: "text-good" },
  "due-soon": { symbol: "▲", label: "Due soon", textClass: "text-soon" },
  overdue: { symbol: "■", label: "Overdue", textClass: "text-alert" },
  "needs-repair": { symbol: "◆", label: "Needs repair", textClass: "text-alert" },
  "no-data": { symbol: "○", label: "No data", textClass: "text-unknown" },
  untracked: { symbol: "—", label: "Untracked", textClass: "text-unknown" },
};

export function statusTone(status: HealthStatus | null): StatusTone {
  if (status === null) return "unknown";
  if (status === "good") return "good";
  if (status === "due-soon") return "soon";
  if (status === "no-data") return "unknown";
  return "alert";
}

export function findComponent(key: ComponentKey) {
  const component = garageComponents.find((candidate) => candidate.key === key);

  if (!component) {
    throw new Error(`Unknown component key: ${key}`);
  }

  return component;
}
