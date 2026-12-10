import { describe, expect, it } from "vitest";
import type { StatusByKey } from "../car-status";
import { componentKeys } from "../catalog";
import { repairPulseKeys } from "./repair-pulse";

describe("repairPulseKeys", () => {
  it("pulses only the parts with an open problem", () => {
    const statuses: StatusByKey = {
      suspension: "needs-repair",
      tires: "overdue",
      engine: "good",
    };

    expect(repairPulseKeys(componentKeys, statuses)).toEqual(["suspension"]);
  });

  it("pulses nothing while the statuses are still loading", () => {
    expect(repairPulseKeys(componentKeys, {})).toEqual([]);
  });
});
