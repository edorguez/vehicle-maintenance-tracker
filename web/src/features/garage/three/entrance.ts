import { CAR_PARTS } from "../car-parts";
import type { ComponentKey } from "../catalog";

/**
 * DESIGN.md draws the car with its front on +X, so a part's front edge is the
 * largest x of its own meshes. The entrance uses it to arrive front to back.
 */
export function partFrontX(key: ComponentKey): number {
  return Math.max(...CAR_PARTS[key].meshes.map((mesh) => mesh.position[0]));
}

/**
 * The shell arrives first: it is the frame the rest of the car materializes
 * inside. Every other part follows from the bumper to the rear.
 */
export function entranceOrder(keys: readonly ComponentKey[]): ComponentKey[] {
  return [...keys].sort((a, b) => {
    if (a === "body") {
      return -1;
    }

    if (b === "body") {
      return 1;
    }

    return partFrontX(b) - partFrontX(a);
  });
}

/**
 * When an ordered part starts materializing: the first one at once, the last
 * one exactly `spread` seconds later, whatever the number of parts.
 */
export function materializeDelay(index: number, count: number, spread: number): number {
  return count <= 1 ? 0 : (index / (count - 1)) * spread;
}

export type SweepStep = {
  key: ComponentKey;
  /** Seconds after the entrance starts. */
  at: number;
};

/**
 * The diagnostic sweep colours the parts in the order it crosses them, front to
 * back. The shell keeps its scan look, so it is not part of the sweep.
 */
export function sweepSchedule(
  keys: readonly ComponentKey[],
  sweep: { delay: number; travel: number },
): SweepStep[] {
  const ordered = entranceOrder(keys).filter((key) => key !== "body");
  const last = ordered.length - 1;

  return ordered.map((key, index) => ({
    key,
    at: sweep.delay + (last === 0 ? 0 : (index / last) * sweep.travel),
  }));
}
