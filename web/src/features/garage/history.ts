import { listServiceRecords, type ServiceRecordResponse } from "@/lib/api-client";
import { readProblem } from "@/features/auth/problem";

/** The drawer shows recent work per component; the full list lives in /history. */
export const COMPONENT_HISTORY_LIMIT = 5;

const LOAD_FALLBACK = "The history for this component could not be loaded. Try again.";

/**
 * docs/api.md: GET /service-records?component=... is already ordered newest
 * first, so the drawer never re-sorts the server's deterministic order.
 */
export async function loadComponentHistory(
  key: string,
): Promise<ServiceRecordResponse[]> {
  const { data, error } = await listServiceRecords({
    query: { component: key, page: 1, pageSize: COMPONENT_HISTORY_LIMIT },
  });

  if (!data) {
    throw new Error(readProblem(error, LOAD_FALLBACK).message);
  }

  return data.items;
}
