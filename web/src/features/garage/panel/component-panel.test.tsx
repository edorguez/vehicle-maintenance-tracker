import { fireEvent, render, screen, within } from "@testing-library/react";
import { gsap } from "gsap";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

/** Mutable access to one fixture row, so a test can bend a single field. */
function findRow(health: HealthResponse, key: string): ComponentHealthResponse {
  const found = health.components.find((component) => component.key === key);

  if (!found) {
    throw new Error(`Missing test component: ${key}`);
  }

  return found;
}

function renderPanel(overrides: Partial<Parameters<typeof ComponentPanel>[0]> = {}) {  const onRetry = vi.fn();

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

const nativeMatchMedia = window.matchMedia;

afterEach(() => {
  window.matchMedia = nativeMatchMedia;
});

/** Answer both reduced-motion queries consistently, as gsap.matchMedia expects. */
function stubReducedMotion(reduced: boolean) {
  window.matchMedia = vi.fn((query: string) => ({
    matches:
      query === "(prefers-reduced-motion: reduce)"
        ? reduced
        : query === "(prefers-reduced-motion: no-preference)"
          ? !reduced
          : false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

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

    expect(within(battery).getByTestId("life-bar")).toBeInTheDocument();
    expect(within(battery).getByText("21% service life left")).toBeInTheDocument();
  });

  it("reads a string life remaining as well as a number", () => {
    const health = demoHealth();
    findRow(health, "engine").lifeRemaining = "0.62";
    findRow(health, "coolant").lifeRemaining = "0.8";

    const { panel } = renderPanel({ health });

    expect(
      within(panel).getByRole("button", { name: /Engine \(tune-up\)/ }),
    ).toHaveTextContent("62% service life left");

    fireEvent.click(screen.getByRole("radio", { name: "Fluids" }));

    expect(
      within(panel).getByRole("button", { name: /Coolant/ }),
    ).toHaveTextContent("Service life left 80%");
  });

  it("writes last serviced and the due point from both interval dimensions", () => {
    const { panel } = renderPanel();

    expect(
      within(panel).getByRole("button", { name: /Engine \(tune-up\)/ }),
    ).toHaveTextContent("Last Jun 1, 2026 · due Dec 1, 2026 or 53,000 mi");
  });

  it("writes a miles-only due point when the interval has no months", () => {
    const health = demoHealth();
    const engine = findRow(health, "engine");
    engine.dueOn = null;
    engine.intervalMonths = null;

    const { panel } = renderPanel({ health });

    expect(
      within(panel).getByRole("button", { name: /Engine \(tune-up\)/ }),
    ).toHaveTextContent("Last Jun 1, 2026 · due 53,000 mi");
  });

  it("says no service yet for a tracked row without a service point", () => {
    const { panel } = renderPanel();

    expect(
      within(panel).getByRole("button", { name: /Transmission/ }),
    ).toHaveTextContent("No service yet");
  });

  it("draws no life bar for No data, whose life is unknown rather than empty", () => {
    const { panel } = renderPanel();

    const transmission = within(panel).getByRole("button", { name: /Transmission/ });
    const engine = within(panel).getByRole("button", { name: /Engine \(tune-up\)/ });

    expect(within(transmission).queryByTestId("life-bar")).not.toBeInTheDocument();
    expect(within(transmission).queryByText(/service life left/)).not.toBeInTheDocument();
    expect(within(engine).getByTestId("life-bar")).toBeInTheDocument();
  });

  it("skips a component key the catalog does not know instead of selecting it", () => {
    const health = demoHealth();
    health.components.push(component(["moon-roof", "Moon roof", "part", "Good", 0.4]));

    const { panel } = renderPanel({ health });

    expect(within(panel).queryByText("Moon roof")).not.toBeInTheDocument();
    expect(within(panel).getAllByRole("button")).toHaveLength(11);
    expect(useGarageStore.getState().selectedKey).toBeNull();
  });

  it("shows untracked rows as Untracked and keeps them selectable", () => {
    const { panel } = renderPanel();
    const seats = within(panel).getByRole("button", { name: /Seats/ });

    expect(seats).toHaveTextContent("Untracked");
    expect(seats).toHaveTextContent("No service interval");
    expect(within(seats).queryByTestId("life-bar")).not.toBeInTheDocument();
    expect(within(seats).queryByText(/service life left/)).not.toBeInTheDocument();

    fireEvent.click(seats);

    expect(useGarageStore.getState().selectedKey).toBe("seats");
    expect(seats).toHaveAttribute("aria-current", "true");
  });

  it("selects a tracked row and shares hover with the car", () => {
    const { panel } = renderPanel();
    const brakes = within(panel).getByRole("button", { name: /Brakes/ });

    expect(brakes).not.toHaveAttribute("aria-current");

    fireEvent.click(brakes);
    fireEvent.pointerEnter(brakes);

    expect(useGarageStore.getState().selectedKey).toBe("brakes");
    expect(useGarageStore.getState().hoveredKey).toBe("brakes");
    expect(brakes).toHaveAttribute("aria-current", "true");

    fireEvent.pointerLeave(brakes);

    expect(useGarageStore.getState().hoveredKey).toBeNull();
  });

  it("highlights the row the car is hovering, in both directions", () => {
    const { panel } = renderPanel();
    const tires = within(panel).getByRole("button", { name: /Tires and wheels/ });

    act(() => {
      useGarageStore.getState().hover("tires");
    });

    expect(tires).toHaveClass("border-line");

    act(() => {
      useGarageStore.getState().hover(null);
    });

    expect(tires).not.toHaveClass("border-line");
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

  it("crossfades the panel when the pill switches mode", () => {
    const { panel } = renderPanel();
    const content = panel.lastElementChild as Element;

    fireEvent.click(screen.getByRole("radio", { name: "Fluids" }));

    expect(gsap.getTweensOf(content)).not.toHaveLength(0);
  });

  it("swaps the panel with no crossfade under reduced motion", () => {
    stubReducedMotion(true);

    const { panel } = renderPanel();
    const content = panel.lastElementChild as Element;

    fireEvent.click(screen.getByRole("radio", { name: "Fluids" }));

    expect(within(panel).getByRole("button", { name: /Coolant/ })).toBeInTheDocument();
    expect(gsap.getTweensOf(content)).toHaveLength(0);
  });
});
