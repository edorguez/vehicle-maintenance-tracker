import { getVehicleHealth, type HealthResponse } from "@/lib/api-client";
import { readProblem } from "@/features/auth/problem";

const LOAD_FALLBACK = "The component statuses could not be loaded. Try again.";

/**
 * docs/api.md: GET /vehicle/health calculates every status on read, so the
 * panel never caches a verdict. A failure throws so TanStack Query owns the
 * retry and the panel shows one ProblemDetails message.
 */
export async function loadHealth(): Promise<HealthResponse> {
  const { data, error } = await getVehicleHealth();

  if (!data) {
    throw new Error(readProblem(error, LOAD_FALLBACK).message);
  }

  return data;
}
