import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AttentionItemResponse } from "@/lib/api-client";
import { useGarageStore } from "../store";
import { AttentionRail } from "./attention-rail";

const attention: AttentionItemResponse[] = [
  { kind: "component", key: "suspension", label: "Suspension", status: "NeedsRepair" },
  { kind: "component", key: "tires", label: "Tires and wheels", status: "Overdue" },
  { kind: "renewal", key: "019b0000-0000-7000-8000-000000000020", label: "Inspection", status: "Overdue" },
];

function renderRail(overrides: Partial<Parameters<typeof AttentionRail>[0]> = {}) {
  const onRetry = vi.fn();

  render(
    <AttentionRail
      attention={attention}
      pending={false}
      problem={null}
      onRetry={onRetry}
      {...overrides}
    />,
  );

  return {
    rail: screen.getByRole("complementary", { name: "Needs attention" }),
    onRetry,
  };
}

beforeEach(() => {
  useGarageStore.setState({ selectedKey: null, hoveredKey: null, mode: "parts" });
});

describe("AttentionRail", () => {
  it("keeps the API order and gives each entry a symbol, text and colour", () => {
    const { rail } = renderRail();
    const text = rail.textContent ?? "";

    // docs/domain.md: NeedsRepair, then Overdue, then DueSoon, in API order.
    expect(text.indexOf("Suspension")).toBeLessThan(text.indexOf("Tires and wheels"));
    expect(text.indexOf("Tires and wheels")).toBeLessThan(text.indexOf("Inspection"));

    // Symbol, text and colour for each entry, never colour alone.
    expect(within(rail).getByText("◆")).toHaveClass("text-alert");
    expect(within(rail).getByText("Needs repair")).toBeInTheDocument();
    expect(within(rail).getAllByText("■")).toHaveLength(2);
    expect(within(rail).getAllByText("Overdue")).toHaveLength(2);
    within(rail)
      .getAllByText("■")
      .forEach((symbol) => {
        expect(symbol).toHaveClass("text-alert");
      });
  });

  it("selects the component so the drawer can open", () => {
    renderRail();

    fireEvent.click(screen.getByRole("button", { name: /Suspension/ }));

    expect(useGarageStore.getState().selectedKey).toBe("suspension");
  });

  it("sends renewal attention to paperwork", () => {
    renderRail();

    expect(screen.getByRole("link", { name: /Inspection/ })).toHaveAttribute(
      "href",
      "/paperwork",
    );
  });

  it("says nothing needs attention when the list is empty", () => {
    renderRail({ attention: [] });

    expect(screen.getByText("Nothing needs attention right now.")).toBeInTheDocument();
  });

  it("waits for the statuses before claiming there is nothing to do", () => {
    renderRail({ attention: null, pending: true });

    expect(screen.getByText("Checking for attention…")).toBeInTheDocument();
    expect(
      screen.queryByText("Nothing needs attention right now."),
    ).not.toBeInTheDocument();
  });

  it("explains that attention is unavailable and retries on its own", () => {
    const { onRetry } = renderRail({
      attention: null,
      problem: "The API is unavailable.",
    });

    expect(screen.getByText("Statuses are unavailable.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("ignores a component key the catalog does not know instead of selecting it", () => {
    const { rail } = renderRail({
      attention: [
        { kind: "component", key: "moon-roof", label: "Moon roof", status: "Overdue" },
        ...attention,
      ],
    });

    expect(within(rail).queryByText("Moon roof")).not.toBeInTheDocument();
    expect(within(rail).getAllByRole("button")).toHaveLength(2);
    expect(useGarageStore.getState().selectedKey).toBeNull();
  });
});
