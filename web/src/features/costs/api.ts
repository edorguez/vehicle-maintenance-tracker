import { getCostStats, type CostStatsResponse } from "@/lib/api-client";
import { readProblem } from "@/features/auth/problem";

const LOAD_FALLBACK = "The cost totals could not be loaded. Try again.";

/**
 * docs/api.md: GET /stats/costs returns service-record spending only. Renewal
 * costs never appear here. A failure throws so TanStack Query can retry it and
 * the screen shows one ProblemDetails message.
 */
export async function loadCostStats(): Promise<CostStatsResponse> {
  const { data, error } = await getCostStats();

  if (!data) {
    throw new Error(readProblem(error, LOAD_FALLBACK).message);
  }

  return data;
}
