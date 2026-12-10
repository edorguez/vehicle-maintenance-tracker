/**
 * Fixed component catalog metadata for the client. Names and groups mirror
 * docs/domain.md; the status of each component is never stored here. The panel
 * and the 3D car both read GET /vehicle/health (see car-status.ts), so they
 * cannot disagree about colour or meaning.
 */
export type ComponentGroup = "part" | "fluid" | "untracked";

type ComponentDefinition = {
  key: string;
  name: string;
  group: ComponentGroup;
};

export const garageComponents = [
  { key: "engine", name: "Engine (tune-up)", group: "part" },
  { key: "battery", name: "Battery", group: "part" },
  { key: "brakes", name: "Brakes", group: "part" },
  { key: "tires", name: "Tires and wheels", group: "part" },
  { key: "suspension", name: "Suspension", group: "part" },
  { key: "steering", name: "Steering and alignment", group: "part" },
  { key: "transmission", name: "Transmission", group: "part" },
  { key: "exhaust", name: "Exhaust", group: "part" },
  { key: "engine-oil", name: "Engine oil", group: "fluid" },
  { key: "coolant", name: "Coolant", group: "fluid" },
  { key: "brake-fluid", name: "Brake fluid", group: "fluid" },
  { key: "transmission-fluid", name: "Transmission fluid", group: "fluid" },
  { key: "washer-fluid", name: "Washer fluid", group: "fluid" },
  { key: "seats", name: "Seats", group: "untracked" },
  { key: "radio", name: "Radio and audio", group: "untracked" },
  { key: "body", name: "Body and glass", group: "untracked" },
] as const satisfies readonly ComponentDefinition[];

export type ComponentKey = (typeof garageComponents)[number]["key"];

export const componentKeys: readonly ComponentKey[] = garageComponents.map(
  (component) => component.key,
);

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
