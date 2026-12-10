/**
 * Spike fixture for the 3D car. The panel reads the live health API; the car
 * switches to that data in Task 19, so these demo statuses still match
 * docs/domain.md for now.
 */
import { statusDisplay, type StatusKey, type StatusTone } from "./status";

export type { StatusTone } from "./status";

export type HealthStatus = Exclude<StatusKey, "untracked">;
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

export function statusTone(status: HealthStatus | null): StatusTone {
  return statusDisplay[status ?? "untracked"].tone;
}

export function isComponentKey(value: string): value is ComponentKey {
  return garageComponents.some((component) => component.key === value);
}

export function findComponent(key: ComponentKey) {
  const component = garageComponents.find((candidate) => candidate.key === key);

  if (!component) {
    throw new Error(`Unknown component key: ${key}`);
  }

  return component;
}
