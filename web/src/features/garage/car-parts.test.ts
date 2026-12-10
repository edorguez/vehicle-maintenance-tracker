import { describe, expect, it } from "vitest";
import { CAR_PARTS } from "./car-parts";
import { componentKeys } from "./catalog";

describe("car parts", () => {
  it("has a mesh group definition for every catalog key", () => {
    expect(Object.keys(CAR_PARTS).sort()).toEqual([...componentKeys].sort());
  });

  it("gives every part at least one mesh", () => {
    const partsWithoutMeshes = Object.values(CAR_PARTS)
      .filter((part) => part.meshes.length === 0)
      .map((part) => part.key);

    expect(partsWithoutMeshes).toEqual([]);
  });

  it("draws the body as a shell so smaller parts remain reachable", () => {
    expect(CAR_PARTS.body.meshes.every((mesh) => mesh.shell)).toBe(true);
    expect(CAR_PARTS.tires.meshes.some((mesh) => mesh.shell)).toBe(false);
  });
});
