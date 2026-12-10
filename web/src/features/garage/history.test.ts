import { beforeEach, describe, expect, it, vi } from "vitest";
import { listServiceRecords } from "@/lib/api-client";
import { loadComponentHistory } from "./history";

vi.mock("@/lib/api-client", () => ({
  listServiceRecords: vi.fn(),
}));

const listMock = vi.mocked(listServiceRecords);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("loadComponentHistory", () => {
  it("asks the API for this component, newest first, and returns its items and total", async () => {
    listMock.mockResolvedValue({
      data: { items: [], page: 1, pageSize: 5, total: 12 },
    } as never);

    await expect(loadComponentHistory("tires")).resolves.toEqual({ items: [], total: 12 });
    expect(listMock).toHaveBeenCalledWith({
      query: { component: "tires", page: 1, pageSize: 5 },
    });
  });

  it("converts a string decimal total from the API", async () => {
    listMock.mockResolvedValue({
      data: { items: [], page: 1, pageSize: 5, total: "12" },
    } as never);

    await expect(loadComponentHistory("tires")).resolves.toEqual({ items: [], total: 12 });
  });

  it("throws the ProblemDetails detail so the drawer can show and retry it", async () => {
    listMock.mockResolvedValue({
      error: { detail: "The API is unavailable." },
      response: { status: 503 },
    } as never);

    await expect(loadComponentHistory("tires")).rejects.toThrow("The API is unavailable.");
  });

  it("has its own message when the failure carries no ProblemDetails", async () => {
    listMock.mockResolvedValue({ response: { status: 500 } } as never);

    await expect(loadComponentHistory("tires")).rejects.toThrow(
      "The history for this component could not be loaded. Try again.",
    );
  });
});
