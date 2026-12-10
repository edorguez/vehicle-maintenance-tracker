// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { createVehicle, loadVehicle, updateOdometer } from "./api";

// The generated client needs an absolute base URL outside a browser.
apiClient.setConfig({ baseUrl: "http://web.local" });

const vehicle = {
  id: "019b0000-0000-7000-8000-000000000001",
  make: "Toyota",
  model: "Corolla",
  year: 2019,
  currentMileage: 52_300,
  nickname: "Daily",
  plate: null,
  vin: null,
  notes: null,
  createdAt: "2026-12-10T00:00:00Z",
  updatedAt: "2026-12-10T00:00:00Z",
};

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("createVehicle", () => {
  it("posts the car and returns it", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(vehicle, 201));

    const result = await createVehicle({
      make: "Toyota",
      model: "Corolla",
      year: 2019,
      currentMileage: 52_300,
    });

    expect(result).toEqual({ ok: true, vehicle });
  });

  it("turns a validation problem into field errors", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          title: "One or more validation errors occurred.",
          errors: { vin: ["VIN must be 17 characters and cannot contain I, O or Q."] },
        },
        400,
      ),
    );

    const result = await createVehicle({
      make: "Toyota",
      model: "Corolla",
      year: 2019,
      currentMileage: 52_300,
      vin: "BAD",
    });

    expect(result).toEqual({
      ok: false,
      status: 400,
      problem: {
        message: "One or more validation errors occurred.",
        fieldErrors: { vin: ["VIN must be 17 characters and cannot contain I, O or Q."] },
      },
    });
  });
});

describe("updateOdometer", () => {
  it("puts the new reading and returns the vehicle", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ ...vehicle, currentMileage: 54_100 }));

    const result = await updateOdometer(54_100);

    expect(result).toEqual({ ok: true, vehicle: { ...vehicle, currentMileage: 54_100 } });
  });
});

describe("loadVehicle", () => {
  it("reports the car when the API returns it", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(vehicle));

    await expect(loadVehicle()).resolves.toEqual({ status: "found", vehicle });
  });

  it("treats 404 as not onboarded yet", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 404 }));

    await expect(loadVehicle()).resolves.toEqual({ status: "none" });
  });

  it("does not treat a failing API as a missing car", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));

    await expect(loadVehicle()).resolves.toEqual({ status: "unavailable" });
  });
});
