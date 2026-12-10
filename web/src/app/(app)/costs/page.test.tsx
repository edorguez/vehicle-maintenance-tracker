import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadCostStats } from "@/features/costs/api";
import type { CostStatsResponse } from "@/lib/api-client";
import { queryKeys, RECORD_MUTATION_KEYS } from "@/lib/query-keys";
import CostsPage from "./page";

vi.mock("@/features/costs/api", () => ({
  loadCostStats: vi.fn(),
}));

const loadCostStatsMock = vi.mocked(loadCostStats);

/**
 * docs/domain.md demo seed for a fresh volume seeded in December 2026:
 * ten records, $2,147.00 all time, and $863.00 across January–December 2026
 * (the record exactly twelve months old stays in the all-time total only).
 */
const demoStats: CostStatsResponse = {
  totalAllTime: 2147,
  totalLast12Months: 863,
  recordCount: 10,
  byCategory: [
    { category: "Maintenance", total: 823 },
    { category: "Repair", total: 994 },
    { category: "Inspection", total: 25 },
    { category: "Upgrade", total: 260 },
    { category: "Cosmetic", total: 45 },
    { category: "Other", total: 0 },
  ],
  byMonth: [
    { month: "2026-01", total: 0 },
    { month: "2026-02", total: 0 },
    { month: "2026-03", total: 260 },
    { month: "2026-04", total: 0 },
    { month: "2026-05", total: 119 },
    { month: "2026-06", total: 25 },
    { month: "2026-07", total: 0 },
    { month: "2026-08", total: 74 },
    { month: "2026-09", total: 0 },
    { month: "2026-10", total: 340 },
    { month: "2026-11", total: 45 },
    { month: "2026-12", total: 0 },
  ],
};

const emptyStats: CostStatsResponse = {
  totalAllTime: 0,
  totalLast12Months: 0,
  recordCount: 0,
  byCategory: demoStats.byCategory.map((category) => ({ ...category, total: 0 })),
  byMonth: demoStats.byMonth.map((month) => ({ ...month, total: 0 })),
};

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

  const view = render(
    <QueryClientProvider client={client}>
      <CostsPage />
    </QueryClientProvider>,
  );

  return { client, ...view };
}

beforeEach(() => {
  vi.clearAllMocks();
  loadCostStatsMock.mockResolvedValue(demoStats);
});

describe("CostsPage", () => {
  it("shows the demo totals, every category and all twelve months", async () => {
    renderPage();

    expect(await screen.findByText("$2,147.00")).toBeInTheDocument();
    expect(screen.getByText("$863.00")).toBeInTheDocument();
    expect(screen.getByText("10")).toBeInTheDocument();

    const categories = screen.getByRole("table", {
      name: "Spending by category, service records only",
    });

    // Six categories plus one header row, zeros included (docs/api.md).
    expect(within(categories).getAllByRole("row")).toHaveLength(7);
    expect(within(categories).getByRole("rowheader", { name: "Maintenance" })).toBeInTheDocument();
    expect(within(categories).getByRole("rowheader", { name: "Repair" })).toBeInTheDocument();
    expect(within(categories).getByRole("rowheader", { name: "Inspection" })).toBeInTheDocument();
    expect(within(categories).getByRole("rowheader", { name: "Upgrade" })).toBeInTheDocument();
    expect(within(categories).getByRole("rowheader", { name: "Cosmetic" })).toBeInTheDocument();
    expect(within(categories).getByRole("rowheader", { name: "Other" })).toBeInTheDocument();
    expect(
      within(screen.getByRole("row", { name: "Repair $994.00" })).getByText("$994.00"),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("row", { name: "Other $0.00" })).getByText("$0.00"),
    ).toBeInTheDocument();

    const months = screen.getByRole("table", {
      name: "Spending by month, last 12 months",
    });

    // Twelve months plus one header row, oldest first (docs/api.md).
    expect(within(months).getAllByRole("row")).toHaveLength(13);
    expect(within(months).getByRole("rowheader", { name: "Jan 2026" })).toBeInTheDocument();
    expect(within(months).getByRole("rowheader", { name: "Dec 2026" })).toBeInTheDocument();
    expect(
      within(screen.getByRole("row", { name: /Oct 2026/ })).getByText("$340.00"),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("row", { name: /Jan 2026/ })).getByText("$0.00"),
    ).toBeInTheDocument();
  });

  it("gives both SVG charts a text equivalent and hides the drawing from readers", async () => {
    const { container } = renderPage();

    await screen.findByRole("table", {
      name: "Spending by category, service records only",
    });

    expect(
      screen.getByRole("figure", { name: "Spending by category" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("figure", { name: "Last 12 months" }),
    ).toBeInTheDocument();

    const charts = container.querySelectorAll("svg");

    expect(charts).toHaveLength(2);
    charts.forEach((chart) => {
      expect(chart).toHaveAttribute("aria-hidden", "true");
      expect(chart).toHaveAttribute("focusable", "false");
    });

    // The tables are the equivalents, not just decorative extras.
    expect(
      screen.getByRole("table", { name: "Spending by category, service records only" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("table", { name: "Spending by month, last 12 months" }),
    ).toBeInTheDocument();
  });

  it("says service records only and excludes renewal costs explicitly", async () => {
    renderPage();

    expect(await screen.findByText("$2,147.00")).toBeInTheDocument();
    expect(screen.getByText(/Service records only/)).toBeInTheDocument();
    expect(screen.getByText(/Renewal costs are not included/)).toBeInTheDocument();
    expect(screen.getByText(/insurance, registration, inspection and warranty/i)).toBeInTheDocument();
  });

  it("refetches the totals when a record mutation invalidates the shared key", async () => {
    const { client } = renderPage();

    await screen.findByText("$2,147.00");

    // Task 14's mutation list must still carry the costs key, or saving a record
    // would leave this screen stale.
    expect(RECORD_MUTATION_KEYS).toContain(queryKeys.costs);

    loadCostStatsMock.mockResolvedValueOnce({
      ...demoStats,
      totalAllTime: 2687,
      totalLast12Months: 1403,
      recordCount: 11,
    });

    await client.invalidateQueries({ queryKey: queryKeys.costs });

    expect(await screen.findByText("$2,687.00")).toBeInTheDocument();
    expect(screen.getByText("$1,403.00")).toBeInTheDocument();
    expect(screen.getByText("11")).toBeInTheDocument();
    expect(loadCostStatsMock).toHaveBeenCalledTimes(2);
  });

  it("waits for the totals before rendering zero", async () => {
    loadCostStatsMock.mockReturnValue(new Promise(() => {}));

    renderPage();

    expect(screen.getByRole("status")).toHaveTextContent("Loading costs");
    expect(screen.queryByText("$0.00")).not.toBeInTheDocument();
  });

  it("shows the load failure and retries the request", async () => {
    loadCostStatsMock.mockRejectedValueOnce(new Error("The API is unavailable."));

    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent("The API is unavailable.");

    loadCostStatsMock.mockResolvedValueOnce(demoStats);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("$2,147.00")).toBeInTheDocument();
    expect(loadCostStatsMock).toHaveBeenCalledTimes(2);
  });

  it("explains an empty history instead of drawing twelve empty months", async () => {
    loadCostStatsMock.mockResolvedValue(emptyStats);

    renderPage();

    expect(await screen.findByText(/No service records yet/)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getAllByText("$0.00")).toHaveLength(2);
  });
});
