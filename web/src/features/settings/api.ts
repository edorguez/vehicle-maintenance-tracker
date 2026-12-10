import {
  resetComponentInterval,
  setComponentInterval,
  type ComponentHealthResponse,
} from "@/lib/api-client";
import { readProblem, type AuthProblem } from "@/features/auth/problem";

export type IntervalSaveResult =
  | { ok: true; component: ComponentHealthResponse }
  | { ok: false; status: number; problem: AuthProblem };

export type IntervalResetResult =
  | { ok: true }
  | { ok: false; status: number; problem: AuthProblem };

const SAVE_FALLBACK = "The service interval could not be saved. Try again.";
const RESET_FALLBACK = "The service interval could not be reset. Try again.";

/**
 * docs/api.md: PUT /vehicle/components/{key}/interval replaces both dimensions
 * and replies with the component's recalculated health, so the caller never has
 * to guess the new status.
 */
export async function saveInterval(
  componentKey: string,
  intervalMiles: number | null,
  intervalMonths: number | null,
): Promise<IntervalSaveResult> {
  const { data, error, response } = await setComponentInterval({
    path: { key: componentKey },
    body: { intervalMiles, intervalMonths },
  });

  return data
    ? { ok: true, component: data }
    : {
        ok: false,
        status: response?.status ?? 0,
        problem: readProblem(error, SAVE_FALLBACK),
      };
}

/** docs/api.md: DELETE /vehicle/components/{key}/interval restores both defaults. */
export async function resetInterval(componentKey: string): Promise<IntervalResetResult> {
  const { error, response } = await resetComponentInterval({ path: { key: componentKey } });

  return response?.status === 204
    ? { ok: true }
    : {
        ok: false,
        status: response?.status ?? 0,
        problem: readProblem(error, RESET_FALLBACK),
      };
}
