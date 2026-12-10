import { describe, expect, it } from "vitest";
import { garageComponents } from "./catalog";

// docs/domain.md, component catalog table.
const expectedKeys = [
  "engine",
  "battery",
  "brakes",
  "tires",
  "suspension",
  "steering",
  "transmission",
  "exhaust",
  "engine-oil",
  "coolant",
  "brake-fluid",
  "transmission-fluid",
  "washer-fluid",
  "seats",
  "radio",
  "body",
];

describe("garage catalog", () => {
  it("lists the 13 tracked and 3 untracked catalog keys", () => {
    expect(garageComponents.map((component) => component.key)).toEqual(expectedKeys);
    expect(garageComponents.filter((component) => component.group !== "untracked")).toHaveLength(13);
    expect(
      garageComponents
        .filter((component) => component.group === "untracked")
        .map((component) => component.key),
    ).toEqual(["seats", "radio", "body"]);
  });

  it("carries no statuses, because the car and panel read live health", () => {
    // Task 19 replaced the Task 5 fixture; statuses come from GET /vehicle/health
    // through car-status.ts so the car can never disagree with the list.
    expect(garageComponents.some((component) => "status" in component)).toBe(false);
  });
});
