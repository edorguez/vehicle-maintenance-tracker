import { describe, expect, it } from "vitest";
import { emphasisFor } from "./emphasis";

describe("part emphasis", () => {
  it("shows parts and untracked parts in Parts mode, as the list does", () => {
    expect(emphasisFor("part", "parts", false)).toBe("normal");
    // The panel lists untracked rows in Parts mode, so the car must not dim them.
    expect(emphasisFor("untracked", "parts", false)).toBe("normal");
  });

  it("dims the fluids in Parts mode", () => {
    expect(emphasisFor("fluid", "parts", false)).toBe("dim");
  });

  it("shows fluids in Fluids mode and dims everything else", () => {
    expect(emphasisFor("fluid", "fluids", false)).toBe("normal");
    expect(emphasisFor("part", "fluids", false)).toBe("dim");
    expect(emphasisFor("untracked", "fluids", false)).toBe("dim");
  });

  it("always lights the hovered or selected part, whichever mode is on", () => {
    expect(emphasisFor("fluid", "parts", true)).toBe("active");
    expect(emphasisFor("part", "fluids", true)).toBe("active");
    expect(emphasisFor("untracked", "fluids", true)).toBe("active");
  });
});
