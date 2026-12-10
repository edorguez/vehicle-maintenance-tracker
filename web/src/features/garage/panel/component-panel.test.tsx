import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  ComponentHealthResponse,
  HealthResponse,
} from "@/lib/api-client";
import { useGarageStore } from "../store";
import { ComponentPanel } from "./component-panel";
import { ModePill } from "./mode-pill";

/** [key, name, group, status, lifeRemaining]; matches the docs/domain.md catalog. */
const catalogRows: ReadonlyArray<
  readonly [string, string, string, string | null, number | null]
> = [
  ["engine", "Engine (tune-up)", "part", "Good", 0.62],
  ["battery", "Battery", "part", "DueSoon", 0.21],
  ["brakes", "Brakes", "part", "Good", 0.55],
  ["tires", "Tires and wheels", "part", "Overdue", 0],
  ["suspension", "Suspension", "part", "NeedsRepair", 0],
  ["steering", "Steering and alignment", "part", "Good", 0.71],
  ["transmission", "Transmission", "part", "NoData", null],
  ["exhaust", "Exhaust", "part", "Good", 0.6],
  ["engine-oil", "Engine oil", "fluid", "DueSoon", 0.12],
  ["coolant", "Coolant", "fluid", "Good", 0.8],
  ["brake-fluid", "Brake fluid", "fluid", "Overdue", 0],
  ["transmission-fluid", "Transmission fluid", "fluid", "Good", 0.5],
  ["washer-fluid", "Washer fluid", "fluid", "Good", 0.9],
  ["seats", "Seats", "untracked", null, null],
  ["radio", "Radio and audio", "untracked", null, null],
  ["body", "Body and glass", "untracked", null, null],
];

function component(
  [key, name, group, status, life]: (typeof catalogRows)[number],
): ComponentHealthResponse {
  const hasHistory = life !== null;

  return {
    key,
    name,
    group,
    status,
    lifeRemaining: life,
    lastServicedOn: hasHistory ? "2026-06-01" : null,
    lastServicedMileage: hasHistory ? 48_000 : null,
    dueOn: hasHistory ? "2026-12-01" : null,
    dueAtMileage: hasHistory ? 53_000 : null,
    intervalMiles: group === "untracked" ? null : 6_000,
    intervalMonths: group === "untracked" ? null : 6,
    isCustomInterval: false,
    totalSpent: 0,
    openIssue: null,
  };
}

function demoHealth(): HealthResponse {
  return {
    currentMileage: 52_300,
    summary: { good: 7, dueSoon: 2, overdue: 2, needsRepair: 1, noData: 1 },
    components: catalogRows.map(component),
    attention: [],
  };
}

/** A brand-new account: 13 tracked components without a service point. */
function newUserHealth(): HealthResponse {
  return {
    currentMileage: 20,
    summary: { good: 0, dueSoon: 0, overdue: 0, needsRepair: 0, noData: 13 },
    components: catalogRows.map((row) =>
      component([row[0], row[1], row[2], row[2] === "untracked" ? null : "NoData", null]),
    ),
    attention: [],
  };
}

function renderPanel(overrides: Partial<Parameters<typeof ComponentPanel>[0]> = {}) {
  const onRetry = vi.fn();

  // The pill and the panel are rendered together, as on the garage page, so a
  // mode change is proven end to end rather than by poking the store.
  render(
    <>
      <ModePill />
      <ComponentPanel
        health={demoHealth()}
        pending={false}
        problem={null}
        onRetry={onRetry}
        {...overrides}
      />
    </>,
  );

  return {
    panel: screen.getByRole("region", { name: "Components" }),
    onRetry,
  };
}

const parts = [
  "Engine (tune-up)",
  "Battery",
  "Brakes",
  "Tires and wheels",
  "Suspension",
  "Steering and alignment",
  "Transmission",
  "Exhaust",
];
const fluids = [
  "Engine oil",
  "Coolant",
  "Brake fluid",
  "Transmission fluid",
  "Washer fluid",
];
const untracked = ["Seats", "Radio and audio", "Body and glass"];

beforeEach(() => {
  useGarageStore.setState({ selectedKey: null, hoveredKey: null, mode: "parts" });
});

describe("ComponentPanel", () => {
  it("lists the eight parts and the three untracked rows in Parts mode", () => {
    const { panel } = renderPanel();

    expect(within(panel).getAllByRole("button")).toHaveLength(11);
    [...parts, ...untracked].forEach((name) => {
      expect(within(panel).getByText(name)).toBeInTheDocument();
    });
    fluids.forEach((name) => {
      expect(within(panel).queryByText(name)).not.toBeInTheDocument();
    });
  });

  it("shows each status as a symbol, its text and its colour", () => {
    const { panel } = renderPanel();

    const tires = within(panel).getByRole("button", { name: /Tires and wheels/ });
    const battery = within(panel).getByRole("button", { name: /Battery/ });
    const suspension = within(panel).getByRole("button", { name: /Suspension/ });
    const transmission = within(panel).getByRole("button", { name: /Transmission/ });

    // DESIGN.md symbol table: ● Good, ▲ Due soon, ■ Overdue, ◆ Needs repair.
    expect(tires).toHaveTextContent("■");
    expect(within(tires).getByText("Overdue")).toHaveClass("text-alert");
    expect(battery).toHaveTextContent("▲");
    expect(within(battery).getByText("Due soon")).toHaveClass("text-soon");
    expect(suspension).toHaveTextContent("◆");
    expect(within(suspension).getByText("Needs repair")).toHaveClass("text-alert");
    expect(transmission).toHaveTextContent("○");
    expect(within(transmission).getByText("No data")).toHaveClass("text-unknown");
  });

  it("shows a life bar with its share of service life left", () => {
    const { panel } = renderPanel();

    const battery = within(panel).getByRole("button", { name: /Battery/ });

    expect(within(battery).getByText("21% service life left")).toBeInTheDocument();
  });

  it("shows untracked rows as Untracked and keeps them selectable", () => {
    const { panel } = renderPanel();
    const seats = within(panel).getByRole("button", { name: /Seats/ });

    expect(seats).toHaveTextContent("Untracked");
    expect(within(seats).queryByText(/service life left/)).not.toBeInTheDocument();

    fireEvent.click(seats);

    expect(useGarageStore.getState().selectedKey).toBe("seats");
    expect(seats).toHaveAttribute("aria-pressed", "true");
  });

  it("selects a tracked row and shares hover with the car", () => {
    const { panel } = renderPanel();
    const brakes = within(panel).getByRole("button", { name: /Brakes/ });

    fireEvent.click(brakes);
    fireEvent.pointerEnter(brakes);

    expect(useGarageStore.getState().selectedKey).toBe("brakes");
    expect(useGarageStore.getState().hoveredKey).toBe("brakes");

    fireEvent.pointerLeave(brakes);

    expect(useGarageStore.getState().hoveredKey).toBeNull();
  });

  it("switches to five tank gauges labelled Service life left in Fluids mode", () => {
    const { panel } = renderPanel();

    fireEvent.click(screen.getByRole("radio", { name: "Fluids" }));

    expect(within(panel).getAllByRole("button")).toHaveLength(5);
    expect(within(panel).getAllByText(/Service life left/)).toHaveLength(5);
    fluids.forEach((name) => {
      expect(within(panel).getByText(name)).toBeInTheDocument();
    });
    parts.forEach((name) => {
      expect(within(panel).queryByText(name)).not.toBeInTheDocument();
    });
  });

  it("selects a fluid from its gauge", () => {
    const { panel } = renderPanel();

    fireEvent.click(screen.getByRole("radio", { name: "Fluids" }));
    fireEvent.click(within(panel).getByRole("button", { name: /Coolant/ }));

    expect(useGarageStore.getState().selectedKey).toBe("coolant");
  });

  it("keeps all 13 tracked rows in both modes for a new user, plus untracked rows and a prompt", () => {
    const { panel } = renderPanel({ health: newUserHealth() });

    // Parts mode: eight tracked parts, each No data, and the three untracked rows.
    expect(within(panel).getAllByRole("button")).toHaveLength(11);
    expect(within(panel).getAllByText("No data")).toHaveLength(8);
    expect(within(panel).getAllByText("Untracked")).toHaveLength(3);
    parts.forEach((name) => {
      expect(within(panel).getByText(name)).toBeInTheDocument();
    });
    expect(screen.getByText(/Log your first service/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: "Fluids" }));

    // Fluids mode: the other five tracked rows stay, also as No data.
    expect(within(panel).getAllByRole("button")).toHaveLength(5);
    expect(within(panel).getAllByText("No data")).toHaveLength(5);
    fluids.forEach((name) => {
      expect(within(panel).getByText(name)).toBeInTheDocument();
    });
  });

  it("drops the first-service prompt once a component has a service point", () => {
    renderPanel();

    expect(screen.queryByText(/Log your first service/)).not.toBeInTheDocument();
  });

  it("shows a loading state while the statuses are on their way", () => {
    renderPanel({ pending: true, health: null });

    expect(screen.getByRole("status")).toHaveTextContent("Loading component statuses");
  });

  it("shows the problem and retries the health request", () => {
    const { onRetry } = renderPanel({
      problem: "The API is unavailable.",
      health: null,
    });

    expect(screen.getByRole("alert")).toHaveTextContent("The API is unavailable.");

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("has an empty state when the API returns no components", () => {
    const { panel } = renderPanel({
      health: { ...demoHealth(), components: [] },
    });

    expect(screen.getByText("No component statuses are available.")).toBeInTheDocument();
    expect(within(panel).queryByRole("list")).not.toBeInTheDocument();
    expect(within(panel).queryByText("Engine (tune-up)")).not.toBeInTheDocument();
  });
});
