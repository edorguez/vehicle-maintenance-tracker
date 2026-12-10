import { describe, expect, it } from "vitest";
import { formatMileage } from "./format";

describe("formatMileage", () => {
  it("groups thousands for a US reader", () => {
    expect(formatMileage(52_300)).toBe("52,300");
  });

  it("keeps small readings ungrouped", () => {
    expect(formatMileage(0)).toBe("0");
  });
});
