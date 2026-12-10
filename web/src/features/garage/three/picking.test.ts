import type { Object3D } from "three";
import { describe, expect, it } from "vitest";
import { pickComponentKey } from "./picking";

function groupWithKey(key: string): Object3D {
  const group = { userData: { componentKey: key }, parent: null } as unknown as Object3D;
  return group;
}

function meshInsideGroup(key: string): Object3D {
  const group = groupWithKey(key);
  const mesh = { userData: {}, parent: group } as unknown as Object3D;
  return mesh;
}

describe("pickComponentKey", () => {
  it("prefers a smaller part even when the body shell is nearer", () => {
    const intersections = [
      { object: meshInsideGroup("body") },
      { object: meshInsideGroup("tires") },
    ];

    expect(pickComponentKey(intersections)).toBe("tires");
  });

  it("returns the body when only the shell is hit", () => {
    expect(pickComponentKey([{ object: meshInsideGroup("body") }])).toBe("body");
  });

  it("returns the nearest smaller part when two overlap", () => {
    const intersections = [
      { object: meshInsideGroup("brakes") },
      { object: meshInsideGroup("tires") },
    ];

    expect(pickComponentKey(intersections)).toBe("brakes");
  });

  it("resolves the key from an ancestor group", () => {
    expect(pickComponentKey([{ object: meshInsideGroup("engine") }])).toBe("engine");
  });

  it("returns null when nothing carries a component key", () => {
    const plain = { userData: {}, parent: null } as unknown as Object3D;

    expect(pickComponentKey([{ object: plain }])).toBeNull();
    expect(pickComponentKey([])).toBeNull();
  });
});
