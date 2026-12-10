import { beforeEach, describe, expect, it } from "vitest";
import { useGarageStore } from "./store";

describe("garage store", () => {
  beforeEach(() => {
    useGarageStore.setState({ selectedKey: null, hoveredKey: null });
  });

  it("selects a component by key", () => {
    useGarageStore.getState().select("tires");

    expect(useGarageStore.getState().selectedKey).toBe("tires");
  });

  it("shares hover between the car and the list", () => {
    useGarageStore.getState().hover("suspension");

    expect(useGarageStore.getState().hoveredKey).toBe("suspension");
  });

  it("clears hover when the pointer leaves", () => {
    useGarageStore.getState().hover("engine");
    useGarageStore.getState().hover(null);

    expect(useGarageStore.getState().hoveredKey).toBeNull();
  });

  it("starts on parts and switches the panel mode to fluids", () => {
    expect(useGarageStore.getState().mode).toBe("parts");

    useGarageStore.getState().setMode("fluids");

    expect(useGarageStore.getState().mode).toBe("fluids");
  });
});
