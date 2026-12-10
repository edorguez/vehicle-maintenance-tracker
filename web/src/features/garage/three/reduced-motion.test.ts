import { describe, expect, it } from "vitest";
import { autoRotateFor } from "./reduced-motion";

describe("autoRotateFor", () => {
  it("rotates while the user has not interacted and motion is allowed", () => {
    expect(autoRotateFor(false, false)).toBe(true);
  });

  it("stops after the first interaction", () => {
    expect(autoRotateFor(true, false)).toBe(false);
  });

  it("never rotates when reduced motion is requested", () => {
    expect(autoRotateFor(false, true)).toBe(false);
  });
});
