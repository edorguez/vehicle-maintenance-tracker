import { describe, expect, it } from "vitest";
import { recordFormSchema, type RecordFormValues } from "./schema";

const valid: RecordFormValues = {
  performedOn: "2026-12-09",
  mileage: 52_300,
  title: "Oil and filter change",
  category: "Maintenance",
  cost: 74.5,
  shop: "Main Street Garage",
  notes: "",
  componentKeys: ["engine-oil"],
};

function messagesFor(patch: Partial<RecordFormValues>): Record<string, string> {
  const result = recordFormSchema.safeParse({ ...valid, ...patch });

  if (result.success) {
    return {};
  }

  return Object.fromEntries(
    result.error.issues.map((issue) => [String(issue.path[0]), issue.message]),
  );
}

describe("recordFormSchema", () => {
  it("accepts a complete record", () => {
    expect(recordFormSchema.safeParse(valid).success).toBe(true);
  });

  it("accepts zero components", () => {
    expect(
      recordFormSchema.safeParse({ ...valid, componentKeys: [] }).success,
    ).toBe(true);
  });

  it("requires a non-blank title of at most 120 characters", () => {
    expect(messagesFor({ title: "   " }).title).toBe("Enter a title.");
    expect(messagesFor({ title: "a".repeat(121) }).title).toBe(
      "Keep the title to 120 characters.",
    );
  });

  it("keeps the mileage a whole number in 0-2,000,000", () => {
    expect(messagesFor({ mileage: -1 }).mileage).toBe("Mileage cannot be negative.");
    expect(messagesFor({ mileage: 2_000_001 }).mileage).toBe(
      "Mileage cannot exceed 2,000,000.",
    );
    expect(messagesFor({ mileage: 1.5 }).mileage).toBe("Use whole miles.");
  });

  it("keeps the cost in range with at most two decimals", () => {
    expect(messagesFor({ cost: -0.01 }).cost).toBe("Cost cannot be negative.");
    expect(messagesFor({ cost: 1_000_001 }).cost).toBe(
      "Cost cannot exceed 1,000,000.",
    );
    expect(messagesFor({ cost: 12.345 }).cost).toBe("Use at most 2 decimals.");
  });

  it("only accepts the documented categories", () => {
    expect(messagesFor({ category: "Tune-up" as RecordFormValues["category"] }).category).toBe(
      "Choose a category.",
    );
  });

  it("caps the shop and notes lengths", () => {
    expect(messagesFor({ shop: "a".repeat(161) }).shop).toBe(
      "Keep the shop to 160 characters.",
    );
    expect(messagesFor({ notes: "a".repeat(2_001) }).notes).toBe(
      "Keep notes to 2000 characters.",
    );
  });

  it("requires an ISO calendar date", () => {
    expect(messagesFor({ performedOn: "12/09/2026" }).performedOn).toBe(
      "Choose a date.",
    );
  });
});
