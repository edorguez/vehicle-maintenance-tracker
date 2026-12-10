import type { ComponentHealthResponse } from "@/lib/api-client";
import { isComponentKey, type ComponentKey } from "./catalog";
import { statusDisplay, statusKeyFromApi, type StatusKey, type StatusTone } from "./status";

/**
 * The 3D car colours itself from the same live response the panel renders.
 * Task 19 replaced the Task 5 fixture, so there is exactly one source of truth
 * for a component's meaning: GET /vehicle/health.
 *
 * Until health arrives a key is absent; toneFor() then answers "unknown", the
 * same neutral colour as No data, instead of guessing a status.
 */
export type StatusByKey = Partial<Record<ComponentKey, StatusKey>>;

type HealthStatusInput = Pick<ComponentHealthResponse, "key" | "status">;

export function statusesByKey(
  components: readonly HealthStatusInput[] | null | undefined,
): StatusByKey {
  const statuses: StatusByKey = {};

  for (const component of components ?? []) {
    // A key this client does not know would make the scene throw, so it is
    // ignored here exactly as the panel and attention rail ignore it.
    if (isComponentKey(component.key)) {
      statuses[component.key] = statusKeyFromApi(component.status);
    }
  }

  return statuses;
}

/** No status means "not loaded yet", which reads as the neutral unknown tone. */
export function toneFor(status: StatusKey | undefined): StatusTone {
  return statusDisplay[status ?? "no-data"].tone;
}
