import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ComponentHealthResponse, ServiceRecordResponse } from "@/lib/api-client";
import { loadComponentHistory } from "../history";
import { ComponentDrawer } from "./component-drawer";

vi.mock("../history", () => ({
  loadComponentHistory: vi.fn(),
}));

const loadHistoryMock = vi.mocked(loadComponentHistory);

function trackedComponent(overrides: Partial<ComponentHealthResponse> = {}): ComponentHealthResponse {
  return {
    key: "tires",
    name: "Tires and wheels",
    group: "part",
    status: "Overdue",
    lifeRemaining: 0,
    lastServicedOn: "2026-06-07",
    lastServicedMileage: 45_200,
    dueOn: "2026-12-07",
    dueAtMileage: 51_200,
    intervalMiles: 6_000,
    intervalMonths: 6,
    isCustomInterval: false,
    totalSpent: 119,
    openIssue: null,
    ...overrides,
  };
}

const untrackedComponent: ComponentHealthResponse = {
  key: "seats",
  name: "Seats",
  group: "untracked",
  status: null,
  lifeRemaining: null,
  lastServicedOn: null,
  lastServicedMileage: null,
  dueOn: null,
  dueAtMileage: null,
  intervalMiles: null,
  intervalMonths: null,
  isCustomInterval: false,
  totalSpent: 45,
  openIssue: null,
};

const record: ServiceRecordResponse = {
  id: "019b0000-0000-7000-8000-000000000001",
  performedOn: "2026-06-07",
  mileage: 45_200,
  title: "Tire rotation and alignment",
  category: "Maintenance",
  cost: 119,
  shop: "Main Street Tire",
  notes: "",
  componentKeys: ["tires"],
  createdAt: "2026-06-07T18:00:00Z",
  updatedAt: "2026-06-07T18:00:00Z",
};

function renderDrawer(
  component: ComponentHealthResponse,
  onClose = vi.fn(),
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

  render(
    <QueryClientProvider client={client}>
      <ComponentDrawer component={component} onClose={onClose} />
    </QueryClientProvider>,
  );

  return { onClose };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("ComponentDrawer", () => {
  it("shows the live status, last service, due point, interval and spend", async () => {
    loadHistoryMock.mockResolvedValue({ items: [record], total: 1 });

    renderDrawer(trackedComponent());

    const drawer = screen.getByRole("region", { name: "Tires and wheels" });
    const text = drawer.textContent ?? "";

    expect(within(drawer).getByText("Overdue")).toBeInTheDocument();
    expect(text).toContain("Jun 7, 2026");
    expect(text).toContain("45,200 mi");
    expect(text).toContain("51,200 mi");
    expect(text).toContain("6,000 mi");
    expect(text).toContain("6 months");
    expect(text).toContain("Generic estimate. Check your owner's manual.");
    expect(text).toContain("$119.00");

    expect(await within(drawer).findByText("Tire rotation and alignment")).toBeInTheDocument();
  });

  it("moves focus into the named region when it opens", () => {
    loadHistoryMock.mockResolvedValue({ items: [], total: 0 });

    renderDrawer(trackedComponent());

    expect(screen.getByRole("region", { name: "Tires and wheels" })).toHaveFocus();
  });

  it("says how many records exist beyond the page it fetched", async () => {
    const records = Array.from({ length: 5 }, (_, index) => ({
      ...record,
      id: `019b0000-0000-7000-8000-00000000000${index}`,
      title: `Record ${index + 1}`,
    }));

    loadHistoryMock.mockResolvedValue({ items: records, total: 12 });

    renderDrawer(trackedComponent());

    expect(
      await screen.findByText("The 5 most recent of 12 records, newest first."),
    ).toBeInTheDocument();
  });

  it("shows untracked parts as Untracked and without a service interval", async () => {
    loadHistoryMock.mockResolvedValue({ items: [], total: 0 });

    renderDrawer(untrackedComponent);

    const drawer = screen.getByRole("region", { name: "Seats" });

    expect(within(drawer).getByText("Untracked")).toBeInTheDocument();
    expect(within(drawer).getByText("No service interval")).toBeInTheDocument();
    expect(within(drawer).queryByText(/Last serviced/)).not.toBeInTheDocument();
    expect(await within(drawer).findByText("No history yet. Log your first service.")).toBeInTheDocument();
  });

  it("waits for the history instead of claiming there is none", () => {
    loadHistoryMock.mockReturnValue(new Promise(() => {}));

    renderDrawer(trackedComponent());

    expect(screen.getByText("Loading history…")).toBeInTheDocument();
  });

  it("explains a failed history read and retries", async () => {
    loadHistoryMock
      .mockRejectedValueOnce(new Error("The history could not be loaded. Try again."))
      .mockResolvedValueOnce({ items: [record], total: 1 });

    renderDrawer(trackedComponent());

    expect(await screen.findByText("The history could not be loaded. Try again.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Tire rotation and alignment")).toBeInTheDocument();
  });

  it("links to the full history for this component", () => {
    loadHistoryMock.mockResolvedValue({ items: [], total: 0 });

    renderDrawer(trackedComponent());

    expect(screen.getByRole("link", { name: "View all in history" })).toHaveAttribute(
      "href",
      "/history?component=tires",
    );
  });

  it("closes with the button and with Escape", async () => {
    loadHistoryMock.mockResolvedValue({ items: [], total: 0 });

    const { onClose } = renderDrawer(trackedComponent());

    fireEvent.click(screen.getByRole("button", { name: "Close component details" }));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("leaves an Escape already handled by an open dialog to that dialog", () => {
    loadHistoryMock.mockResolvedValue({ items: [], total: 0 });

    const { onClose } = renderDrawer(trackedComponent());
    const handled = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    });

    handled.preventDefault();
    window.dispatchEvent(handled);

    expect(onClose).not.toHaveBeenCalled();
  });
});
