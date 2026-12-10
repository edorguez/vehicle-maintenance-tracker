import type { Object3D } from "three";
import type { ComponentKey } from "../catalog";

/**
 * R3F sorts intersections nearest first and includes every hit, even through
 * the translucent body shell. Prefer the nearest smaller part; fall back to the
 * shell so the body stays selectable without blocking anything.
 * Source: https://r3f.docs.pmnd.rs/api/events#event-data
 */
export function pickComponentKey(
  intersections: readonly { object: Object3D }[],
): ComponentKey | null {
  let shell: ComponentKey | null = null;

  for (const { object } of intersections) {
    const key = keyForObject(object);

    if (key === null) continue;
    if (key !== "body") return key;
    shell ??= key;
  }

  return shell;
}

function keyForObject(object: Object3D): ComponentKey | null {
  let current: Object3D | null = object;

  while (current) {
    const key: unknown = current.userData.componentKey;

    if (typeof key === "string") {
      return key as ComponentKey;
    }

    current = current.parent;
  }

  return null;
}
