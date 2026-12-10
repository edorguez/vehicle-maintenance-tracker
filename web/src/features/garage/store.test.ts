import { beforeEach, describe, expect, it } from "vitest";
import { useGarageStore } from "./store";

describe("garage store", () => {
  beforeEach(() => {
    useGarageStore.setState({
      selectedKey: null,
      hoveredKey: null,
      mode: "parts",
      interacted: false,
      selectionTrigger: null,
    });
  });

  it("selects a component by key and stops the idle rotation", () => {
    useGarageStore.getState().select("tires");

    expect(useGarageStore.getState().selectedKey).toBe("tires");
    expect(useGarageStore.getState().interacted).toBe(true);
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

  it("clears the selection when the drawer closes", () => {
    useGarageStore.getState().select("engine");
    useGarageStore.getState().clearSelection();

    expect(useGarageStore.getState().selectedKey).toBeNull();
  });

  it("returns focus to the control that opened the drawer", () => {
    const trigger = document.createElement("button");
    document.body.append(trigger);

    useGarageStore.getState().select("engine", trigger);
    trigger.blur();
    useGarageStore.getState().clearSelection();

    expect(document.activeElement).toBe(trigger);
    expect(useGarageStore.getState().selectionTrigger).toBeNull();

    trigger.remove();
  });

  it("starts on parts and switches the panel mode to fluids", () => {
    expect(useGarageStore.getState().mode).toBe("parts");

    useGarageStore.getState().setMode("fluids");

    expect(useGarageStore.getState().mode).toBe("fluids");
  });
});
