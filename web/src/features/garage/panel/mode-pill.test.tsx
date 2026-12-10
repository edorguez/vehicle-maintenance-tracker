import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { ModePill } from "./mode-pill";
import { useGarageStore } from "../store";

function setUp() {
  render(<ModePill />);

  return {
    parts: screen.getByRole("radio", { name: "Parts" }),
    fluids: screen.getByRole("radio", { name: "Fluids" }),
  };
}

beforeEach(() => {
  useGarageStore.setState({ mode: "parts" });
});

describe("ModePill", () => {
  it("offers Parts and Fluids as one labelled choice", () => {
    setUp();

    expect(
      screen.getByRole("radiogroup", { name: "Show parts or fluids" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Parts" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(screen.getByRole("radio", { name: "Fluids" })).toHaveAttribute(
      "aria-checked",
      "false",
    );
  });

  it("switches the mode when an option is chosen", () => {
    const { fluids } = setUp();

    fireEvent.click(fluids);

    expect(useGarageStore.getState().mode).toBe("fluids");
    expect(fluids).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Parts" })).toHaveAttribute(
      "aria-checked",
      "false",
    );
  });

  it("moves and selects with the arrow keys", () => {
    const { parts, fluids } = setUp();
    parts.focus();

    fireEvent.keyDown(parts, { key: "ArrowRight" });
    expect(useGarageStore.getState().mode).toBe("fluids");
    expect(fluids).toHaveFocus();

    fireEvent.keyDown(fluids, { key: "ArrowLeft" });
    expect(useGarageStore.getState().mode).toBe("parts");
    expect(parts).toHaveFocus();
  });

  it("wraps around at both ends and supports Home and End", () => {
    const { parts, fluids } = setUp();
    parts.focus();

    fireEvent.keyDown(parts, { key: "ArrowLeft" });
    expect(useGarageStore.getState().mode).toBe("fluids");

    fireEvent.keyDown(fluids, { key: "Home" });
    expect(useGarageStore.getState().mode).toBe("parts");
    expect(parts).toHaveFocus();

    fireEvent.keyDown(parts, { key: "End" });
    expect(useGarageStore.getState().mode).toBe("fluids");
    expect(fluids).toHaveFocus();
  });

  it("keeps one tab stop: only the checked option is tabbable", () => {
    const { parts, fluids } = setUp();

    expect(parts).toHaveAttribute("tabindex", "0");
    expect(fluids).toHaveAttribute("tabindex", "-1");

    fireEvent.click(fluids);

    expect(parts).toHaveAttribute("tabindex", "-1");
    expect(fluids).toHaveAttribute("tabindex", "0");
  });
});
