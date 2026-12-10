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

describe("garage fixture", () => {
  it("lists the 13 tracked and 3 untracked catalog keys", () => {
    expect(garageComponents.map((component) => component.key)).toEqual(expectedKeys);
    expect(garageComponents.filter((component) => component.group !== "untracked")).toHaveLength(13);
    expect(
      garageComponents
        .filter((component) => component.group === "untracked")
        .map((component) => component.key),
    ).toEqual(["seats", "radio", "body"]);
  });

  it("uses the demo seed statuses", () => {
    const byKey = Object.fromEntries(
      garageComponents.map((component) => [component.key, component.status]),
    );

    expect(byKey.suspension).toBe("needs-repair");
    expect(byKey.tires).toBe("overdue");
    expect(byKey["brake-fluid"]).toBe("overdue");
    expect(byKey.battery).toBe("due-soon");
    expect(byKey["engine-oil"]).toBe("due-soon");
    expect(byKey.transmission).toBe("no-data");
    expect(byKey.engine).toBe("good");
    expect(byKey.seats).toBeNull();
  });
});
