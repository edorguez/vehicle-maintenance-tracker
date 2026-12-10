import { describe, expect, it } from "vitest";
import { componentKeys } from "../catalog";
import {
  entranceOrder,
  materializeDelay,
  partFrontX,
  sweepSchedule,
  type SweepStep,
} from "./entrance";

describe("partFrontX", () => {
  it("reads the front edge of a part from its own meshes", () => {
    // The radiator sits against the front bumper, the seats in the cabin.
    expect(partFrontX("coolant")).toBeGreaterThan(partFrontX("seats"));
    expect(partFrontX("engine")).toBeGreaterThan(partFrontX("transmission"));
  });
});

describe("entranceOrder", () => {
  it("frames the car with the shell, then arrives front to back", () => {
    const order = entranceOrder(componentKeys);

    expect(order[0]).toBe("body");
    expect(order).toHaveLength(componentKeys.length);
    expect(order.indexOf("coolant")).toBeLessThan(order.indexOf("steering"));
    expect(order.indexOf("steering")).toBeLessThan(order.indexOf("transmission"));
    expect(order.indexOf("transmission")).toBeLessThan(order.indexOf("exhaust"));
    expect(order.indexOf("exhaust")).toBeLessThan(order.indexOf("seats"));
  });

  it("keeps every catalog key exactly once", () => {
    const order = entranceOrder(componentKeys);

    expect(new Set(order).size).toBe(componentKeys.length);
  });
});

describe("materializeDelay", () => {
  it("spreads the parts across the materialize window, front first", () => {
    expect(materializeDelay(0, 16, 0.45)).toBe(0);
    expect(materializeDelay(15, 16, 0.45)).toBeCloseTo(0.45);
    expect(materializeDelay(1, 16, 0.45)).toBeGreaterThan(0);
    expect(materializeDelay(7, 16, 0.45)).toBeLessThan(materializeDelay(8, 16, 0.45));
  });

  it("starts at once when there is only one part", () => {
    expect(materializeDelay(0, 1, 0.45)).toBe(0);
  });
});

describe("sweepSchedule", () => {
  const timing = { delay: 0.95, travel: 0.7 };

  it("colours the parts, never the shell, front to back", () => {
    const steps = sweepSchedule(componentKeys, timing);

    expect(steps.map((step) => step.key)).not.toContain("body");
    expect(steps).toHaveLength(componentKeys.length - 1);
    expect(steps[0]).toMatchObject({ key: "coolant", at: timing.delay });
    expect(steps.at(-1)?.at).toBeCloseTo(timing.delay + timing.travel);
  });

  it("never schedules a part before the one in front of it", () => {
    const steps = sweepSchedule(componentKeys, timing);

    for (let index = 1; index < steps.length; index += 1) {
      const previous = steps[index - 1] as SweepStep;
      const current = steps[index] as SweepStep;

      expect(current.at).toBeGreaterThan(previous.at);
    }
  });
});
