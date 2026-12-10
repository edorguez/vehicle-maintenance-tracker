import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadHealth } from "@/features/garage/health-api";
import { loadComponentHistory } from "@/features/garage/history";
import { useGarageStore } from "@/features/garage/store";
import type { ComponentHealthResponse, HealthResponse } from "@/lib/api-client";
import GaragePage from "./page";

// three.js is not the subject here; the stage has its own tests.
vi.mock("next/dynamic", () => ({
  default: () => () => <p data-testid="car-stage">3D car</p>,
}));

vi.mock("@/features/garage/health-api", () => ({
  loadHealth: vi.fn(),
}));

vi.mock("@/features/garage/history", () => ({
  loadComponentHistory: vi.fn(),
}));

const loadHealthMock = vi.mocked(loadHealth);
const loadHistoryMock = vi.mocked(loadComponentHistory);

function component(
  key: string,
  name: string,
  group: string,
  status: string | null,
  life: number | null,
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

const health: HealthResponse = {
  currentMileage: 52_300,
  summary: { good: 0, dueSoon: 0, overdue: 1, needsRepair: 1, noData: 0 },
  components: [
    component("tires", "Tires and wheels", "part", "Overdue", 0),
    component("brakes", "Brakes", "part", "NeedsRepair", 0),
    component("engine-oil", "Engine oil", "fluid", "Good", 0.7),
    component("seats", "Seats", "untracked", null, null),
  ],
  attention: [
    { kind: "component", key: "brakes", label: "Brakes", status: "NeedsRepair" },
    { kind: "component", key: "tires", label: "Tires and wheels", status: "Overdue" },
  ],
};

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

  render(
    <QueryClientProvider client={client}>
      <GaragePage />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  useGarageStore.setState({ selectedKey: null, hoveredKey: null, mode: "parts" });
  loadHealthMock.mockResolvedValue(health);
  loadHistoryMock.mockResolvedValue({ items: [], total: 0 });
});

describe("GaragePage", () => {
  it("shows the live component panel and the attention rail from one health read", async () => {
    renderPage();

    const panel = await screen.findByRole("region", { name: "Components" });

    expect(
      await within(panel).findByRole("button", { name: /Tires and wheels/ }),
    ).toBeInTheDocument();
    expect(within(panel).getByRole("button", { name: /Seats/ })).toBeInTheDocument();

    const rail = screen.getByRole("complementary", { name: "Needs attention" });

    expect(within(rail).getByRole("button", { name: /Brakes/ })).toBeInTheDocument();
  });

  it("labels a hovered part with the live status, not a fixture", async () => {
    renderPage();

    const panel = await screen.findByRole("region", { name: "Components" });

    fireEvent.pointerEnter(
      await within(panel).findByRole("button", { name: /Brakes/ }),
    );

    const stage = screen.getByRole("region", { name: "Garage" });

    // The brakes are Needs repair in health, and the stage label must agree.
    expect(within(stage).getByText("Brakes")).toBeInTheDocument();
    expect(within(stage).getByText("Needs repair")).toBeInTheDocument();
  });

  it("opens the component drawer from the attention rail", async () => {
    renderPage();

    const rail = await screen.findByRole("complementary", { name: "Needs attention" });

    fireEvent.click(await within(rail).findByRole("button", { name: /Brakes/ }));

    const drawer = await screen.findByRole("region", { name: "Brakes" });

    expect(useGarageStore.getState().selectedKey).toBe("brakes");
    expect(within(drawer).getByText("Needs repair")).toBeInTheDocument();
    expect(
      await within(drawer).findByText("No history yet. Log your first service."),
    ).toBeInTheDocument();
  });

  it("opens the same drawer from a panel row and closes it back to a clean state", async () => {
    renderPage();

    const panel = await screen.findByRole("region", { name: "Components" });
    const tires = await within(panel).findByRole("button", { name: /Tires and wheels/ });

    fireEvent.click(tires);

    const drawer = await screen.findByRole("region", { name: "Tires and wheels" });

    expect(useGarageStore.getState().selectedKey).toBe("tires");
    expect(drawer).toHaveFocus();

    fireEvent.click(within(drawer).getByRole("button", { name: "Close component details" }));

    expect(screen.queryByRole("region", { name: "Tires and wheels" })).not.toBeInTheDocument();
    expect(useGarageStore.getState().selectedKey).toBeNull();
    expect(tires).toHaveFocus();
  });

  it("keeps the pill and states the panel is loading", async () => {
    loadHealthMock.mockReturnValue(new Promise(() => {}));

    renderPage();

    expect(screen.getByRole("status")).toHaveTextContent("Loading component statuses");
    expect(screen.getByRole("radio", { name: "Parts" })).toBeInTheDocument();
    expect(screen.getByText("Checking for attention…")).toBeInTheDocument();
  });

  it("shows the same failure in the panel and the rail and retries from either", async () => {
    loadHealthMock.mockRejectedValueOnce(new Error("The API is unavailable."));

    renderPage();

    const panel = screen.getByRole("region", { name: "Components" });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The API is unavailable.",
    );
    expect(screen.getByText("Statuses are unavailable.")).toBeInTheDocument();
    expect(within(panel).getByRole("button", { name: "Try again" })).toBeInTheDocument();
    // The rail retries on its own instead of pointing at the panel's button.
    expect(screen.getAllByRole("button", { name: "Try again" })).toHaveLength(2);

    fireEvent.click(within(panel).getByRole("button", { name: "Try again" }));

    expect(
      await within(panel).findByRole("button", { name: /Tires and wheels/ }),
    ).toBeInTheDocument();
  });
});
