import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetComponentInterval, setComponentInterval } from "@/lib/api-client";
import { resetInterval, saveInterval } from "./api";

vi.mock("@/lib/api-client", () => ({
  setComponentInterval: vi.fn(),
  resetComponentInterval: vi.fn(),
}));

const setComponentIntervalMock = vi.mocked(setComponentInterval);
const resetComponentIntervalMock = vi.mocked(resetComponentInterval);

const tires = {
  key: "tires",
  name: "Tires and wheels",
  group: "part",
  status: "Overdue",
  lifeRemaining: 0,
  lastServicedOn: "2026-06-01",
  lastServicedMileage: 48_000,
  dueOn: null,
  dueAtMileage: 50_000,
  intervalMiles: 1_000,
  intervalMonths: null,
  isCustomInterval: true,
  totalSpent: 119,
  openIssue: null,
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("saveInterval", () => {
  it("sends both dimensions and returns the recalculated component", async () => {
    setComponentIntervalMock.mockResolvedValue({ data: tires } as never);

    await expect(saveInterval("tires", 1_000, null)).resolves.toEqual({
      ok: true,
      component: tires,
    });
    expect(setComponentIntervalMock).toHaveBeenCalledWith({
      path: { key: "tires" },
      body: { intervalMiles: 1_000, intervalMonths: null },
    });
  });

  it("returns the field error so the row can name the bad value", async () => {
    setComponentIntervalMock.mockResolvedValue({
      error: {
        detail: "One or more validation errors occurred.",
        errors: { intervalMiles: ["Miles must be between 500 and 200000."] },
      },
      response: { status: 400 },
    } as never);

    const result = await saveInterval("tires", 1, 6);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(400);
      expect(result.problem.fieldErrors.intervalMiles).toEqual([
        "Miles must be between 500 and 200000.",
      ]);
    }
  });

  it("has its own message when the failure carries no ProblemDetails", async () => {
    setComponentIntervalMock.mockResolvedValue({ response: { status: 500 } } as never);

    const result = await saveInterval("tires", 5_000, 6);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.problem.message).toBe(
        "The service interval could not be saved. Try again.",
      );
    }
  });
});

describe("resetInterval", () => {
  it("treats 204 as success and deletes the override for that key", async () => {
    resetComponentIntervalMock.mockResolvedValue({ response: { status: 204 } } as never);

    await expect(resetInterval("tires")).resolves.toEqual({ ok: true });
    expect(resetComponentIntervalMock).toHaveBeenCalledWith({ path: { key: "tires" } });
  });

  it("reports a failed reset instead of pretending the defaults are back", async () => {
    resetComponentIntervalMock.mockResolvedValue({
      error: { detail: "Only tracked components can have an interval." },
      response: { status: 400 },
    } as never);

    const result = await resetInterval("seats");

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.problem.message).toBe("Only tracked components can have an interval.");
    }
  });
});
