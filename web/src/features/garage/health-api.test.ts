import { beforeEach, describe, expect, it, vi } from "vitest";
import { getVehicleHealth } from "@/lib/api-client";
import { loadHealth } from "./health-api";

vi.mock("@/lib/api-client", () => ({
  getVehicleHealth: vi.fn(),
}));

const getVehicleHealthMock = vi.mocked(getVehicleHealth);

const health = {
  currentMileage: 52_300,
  summary: { good: 7, dueSoon: 2, overdue: 2, needsRepair: 1, noData: 1 },
  components: [],
  attention: [],
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("loadHealth", () => {
  it("returns the health payload from GET /vehicle/health", async () => {
    getVehicleHealthMock.mockResolvedValue({ data: health } as never);

    await expect(loadHealth()).resolves.toEqual(health);
  });

  it("throws the ProblemDetails detail so the panel can show and retry it", async () => {
    getVehicleHealthMock.mockResolvedValue({
      error: { detail: "The API is unavailable." },
      response: { status: 503 },
    } as never);

    await expect(loadHealth()).rejects.toThrow("The API is unavailable.");
  });

  it("has its own message when the failure carries no ProblemDetails", async () => {
    getVehicleHealthMock.mockResolvedValue({ response: { status: 500 } } as never);

    await expect(loadHealth()).rejects.toThrow(
      "The component statuses could not be loaded. Try again.",
    );
  });
});
