import type { StatusByKey } from "../car-status";
import type { ComponentKey } from "../catalog";

/**
 * DESIGN.md: a part that Needs repair pulses slowly. It is a motion loop, so
 * the scene asks which parts may breathe before it creates any material for it.
 */
export function repairPulseKeys(
  keys: readonly ComponentKey[],
  statuses: StatusByKey,
): ComponentKey[] {
  return keys.filter((key) => statuses[key] === "needs-repair");
}
