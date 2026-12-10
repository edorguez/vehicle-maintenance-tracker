import type { ComponentHealthResponse, HealthResponse } from "@/lib/api-client";
import { statusesByKey, toneFor } from "./car-status";
import { isComponentKey, type ComponentKey } from "./catalog";
import type { StatusTone } from "./status";

/** One component whose status or service life moved when a service was saved. */
export type SavedChange = {
  key: ComponentKey;
  /** DESIGN.md service-saved hero: alert (overdue/repair) easing to good/soon. */
  fromTone: StatusTone;
  toTone: StatusTone;
  /** Service life in whole percent before and after; null for No data. */
  fromLife: number | null;
  toLife: number | null;
  /** True only for the red-to-green moment the car and the bar animate. */
  healed: boolean;
};

function lifeOf(
  components: readonly ComponentHealthResponse[] | undefined,
  key: ComponentKey,
): number | null {
  const component = components?.find((candidate) => candidate.key === key);

  if (component === undefined || component.lifeRemaining === null) {
    return null;
  }

  return Math.round(Number(component.lifeRemaining) * 100);
}

/**
 * DESIGN.md "Service saved": the parts on the saved record move from their old
 * status to their new one. The odometer can nudge every tracked component, so
 * the diff is limited to the keys the user actually tagged on the record.
 *
 * A component that did not move is left out, so a save for unrelated parts does
 * not animate the whole car.
 */
export function savedChanges(
  previous: HealthResponse | null,
  next: HealthResponse | null,
  keys: readonly string[],
): SavedChange[] {
  if (previous === null || next === null) {
    return [];
  }

  const before = statusesByKey(previous.components);
  const after = statusesByKey(next.components);
  const changes: SavedChange[] = [];
  const seen = new Set<ComponentKey>();

  for (const rawKey of keys) {
    if (!isComponentKey(rawKey) || seen.has(rawKey)) {
      continue;
    }

    seen.add(rawKey);
    const fromTone = toneFor(before[rawKey]);
    const toTone = toneFor(after[rawKey]);
    const fromLife = lifeOf(previous.components, rawKey);
    const toLife = lifeOf(next.components, rawKey);

    if (fromTone === toTone && fromLife === toLife) {
      continue;
    }

    changes.push({
      key: rawKey,
      fromTone,
      toTone,
      fromLife,
      toLife,
      // Good is unreachable from Needs repair without the issue resolving, so
      // alert→good/soon is exactly the red-to-green story in DESIGN.md.
      healed: fromTone === "alert" && (toTone === "good" || toTone === "soon"),
    });
  }

  return changes;
}
