import { describe, expect, it } from "vitest";
import { formatMileage, formatMonth, formatRecordDate, formatUsd } from "./format";

describe("formatMileage", () => {
  it("groups thousands for a US reader", () => {
    expect(formatMileage(52_300)).toBe("52,300");
  });

  it("keeps small readings ungrouped", () => {
    expect(formatMileage(0)).toBe("0");
  });
});

describe("formatUsd", () => {
  it("always shows two decimals and a dollar sign", () => {
    expect(formatUsd(540)).toBe("$540.00");
    expect(formatUsd(79.5)).toBe("$79.50");
    expect(formatUsd(0)).toBe("$0.00");
  });

  it("accepts the string decimals the API may send", () => {
    expect(formatUsd("2147.00")).toBe("$2,147.00");
  });
});

describe("formatRecordDate", () => {
  it("writes a plain calendar day without shifting it through a time zone", () => {
    expect(formatRecordDate("2026-12-08")).toBe("Dec 8, 2026");
    expect(formatRecordDate("2026-01-01")).toBe("Jan 1, 2026");
  });
});

describe("formatMonth", () => {
  it("writes a calendar month with its year, again in UTC", () => {
    expect(formatMonth("2026-01")).toBe("Jan 2026");
    expect(formatMonth("2026-12")).toBe("Dec 2026");
  });
});
