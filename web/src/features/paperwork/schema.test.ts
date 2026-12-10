import { describe, expect, it } from "vitest";
import { costFromInput, renewalFormSchema } from "./schema";

const valid = {
  type: "Insurance" as const,
  provider: "Example Mutual",
  expiresOn: "2026-12-30",
  cost: "720.00",
  notes: "Policy 123",
};

describe("renewalFormSchema", () => {
  it("accepts the documented shape", () => {
    expect(renewalFormSchema.safeParse(valid).success).toBe(true);
  });

  it("accepts an empty cost as no cost at all", () => {
    const result = renewalFormSchema.safeParse({ ...valid, cost: "" });

    expect(result.success).toBe(true);
    expect(costFromInput("  ")).toBeNull();
    expect(costFromInput("720.50")).toBe(720.5);
  });

  it.each([
    ["three decimals", "720.125"],
    ["a negative amount", "-1"],
    ["a currency symbol", "$720"],
    ["more than 1,000,000", "1000001"],
  ])("rejects a cost with %s", (_label, cost) => {
    expect(renewalFormSchema.safeParse({ ...valid, cost }).success).toBe(false);
  });

  it("rejects a provider over 160 characters", () => {
    expect(
      renewalFormSchema.safeParse({ ...valid, provider: "a".repeat(161) }).success,
    ).toBe(false);
  });

  it("rejects notes over 2000 characters", () => {
    expect(
      renewalFormSchema.safeParse({ ...valid, notes: "a".repeat(2001) }).success,
    ).toBe(false);
  });

  it("rejects a missing or badly formed expiry date", () => {
    expect(renewalFormSchema.safeParse({ ...valid, expiresOn: "" }).success).toBe(false);
    expect(renewalFormSchema.safeParse({ ...valid, expiresOn: "30/12/2026" }).success).toBe(
      false,
    );
  });

  it("rejects an expiry date before 1950, as the API does", () => {
    expect(renewalFormSchema.safeParse({ ...valid, expiresOn: "1949-12-31" }).success).toBe(
      false,
    );
  });

  it("rejects a type the domain does not know", () => {
    expect(renewalFormSchema.safeParse({ ...valid, type: "Tax" }).success).toBe(false);
  });
});
