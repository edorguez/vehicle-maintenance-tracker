import { describe, expect, it } from "vitest";
import { focusPose, partCenter } from "./focus";

function distance(a: readonly [number, number, number], b: readonly [number, number, number]) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

describe("partCenter", () => {
  it("uses the middle of a single-mesh part", () => {
    expect(partCenter("engine")).toEqual([1.45, 0.62, 0]);
  });

  it("uses the middle of a part spread across four wheels", () => {
    const center = partCenter("tires");

    expect(center[0]).toBeCloseTo(0, 10);
    expect(center[1]).toBeCloseTo(0.35, 10);
    expect(center[2]).toBeCloseTo(0, 10);
  });
});

describe("focusPose", () => {
  it("keeps the viewing direction and moves to a fixed distance from the part", () => {
    const point: [number, number, number] = [0, 0.35, 0];
    const camera: [number, number, number] = [5.6, 3.2, 5.6];
    const target: [number, number, number] = [0, 0.7, 0];

    const pose = focusPose(point, camera, target);

    expect(pose.target).toEqual(point);
    expect(distance(pose.position, point)).toBeCloseTo(4.2, 5);
    // The camera stays on the same side of the car; it does not swing around.
    expect(pose.position[0]).toBeGreaterThan(point[0]);
    expect(pose.position[2]).toBeGreaterThan(point[2]);
    expect(pose.position[1]).toBeGreaterThan(point[1]);
  });

  it("uses a sane direction when the camera already sits on the target", () => {
    const point: [number, number, number] = [1, 1, 1];
    const pose = focusPose(point, point, point);

    expect(distance(pose.position, point)).toBeCloseTo(4.2, 5);
  });
});
