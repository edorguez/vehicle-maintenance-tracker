import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { gsap } from "gsap";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ComponentHealthResponse, ServiceRecordResponse } from "@/lib/api-client";
import { loadCatalog } from "@/features/history/api";
import { loadComponentHistory } from "../history";
import { ComponentDrawer } from "./component-drawer";

vi.mock("../history", () => ({
  loadComponentHistory: vi.fn(),
}));

// The drawer's Log service action opens the shared log-service dialog, which
// reads the fixed catalog once and writes through the history API.
vi.mock("@/features/history/api", () => ({
  createRecord: vi.fn(),
  updateRecord: vi.fn(),
  loadCatalog: vi.fn(),
}));

const loadHistoryMock = vi.mocked(loadComponentHistory);
const loadCatalogMock = vi.mocked(loadCatalog);

const catalog = [
  {
    key: "tires",
    name: "Tires and wheels",
    group: "part",
    defaultIntervalMiles: 6_000,
    defaultIntervalMonths: 6,
  },
  {
    key: "engine-oil",
    name: "Engine oil",
    group: "fluid",
    defaultIntervalMiles: 5_000,
    defaultIntervalMonths: 6,
  },
  {
    key: "seats",
    name: "Seats",
    group: "untracked",
    defaultIntervalMiles: null,
    defaultIntervalMonths: null,
  },
];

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

  const view = render(
    <QueryClientProvider client={client}>
      <ComponentDrawer
        component={component}
        currentMileage={52_300}
        onClose={onClose}
      />
    </QueryClientProvider>,
  );

  return { client, onClose, ...view };
}

beforeEach(() => {
  vi.clearAllMocks();
  loadHistoryMock.mockResolvedValue({ items: [], total: 0 });
  loadCatalogMock.mockResolvedValue(catalog);
});

const nativeMatchMedia = window.matchMedia;

afterEach(() => {
  window.matchMedia = nativeMatchMedia;
});

/** Answer every condition gsap.matchMedia asks for in the drawer. */
function stubMotion({ reduced, wide }: { reduced: boolean; wide: boolean }) {
  window.matchMedia = vi.fn((query: string) => ({
    matches:
      query === "(prefers-reduced-motion: reduce)"
        ? reduced
        : query === "(prefers-reduced-motion: no-preference)"
          ? !reduced
          : query === "(min-width: 900px)"
            ? wide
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
    renderDrawer(trackedComponent());

    expect(screen.getByRole("region", { name: "Tires and wheels" })).toHaveFocus();
  });

  it("keeps Tab cycling inside the drawer", () => {
    renderDrawer(trackedComponent());

    const drawer = screen.getByRole("region", { name: "Tires and wheels" });
    const close = screen.getByRole("button", { name: "Close component details" });
    const editInterval = screen.getByRole("link", { name: "Edit interval" });

    // From the region itself, Tab enters the first control and Shift+Tab the last.
    fireEvent.keyDown(drawer, { key: "Tab" });
    expect(close).toHaveFocus();

    fireEvent.keyDown(drawer, { key: "Tab", shiftKey: true });
    expect(editInterval).toHaveFocus();

    // Shift+Tab from the first control wraps to the last, Tab from the last
    // control wraps back to the first.
    fireEvent.keyDown(close, { key: "Tab", shiftKey: true });
    expect(editInterval).toHaveFocus();

    fireEvent.keyDown(editInterval, { key: "Tab" });
    expect(close).toHaveFocus();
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

  it("shows untracked parts as Untracked, without interval, report or interval actions", async () => {
    renderDrawer(untrackedComponent);

    const drawer = screen.getByRole("region", { name: "Seats" });

    expect(within(drawer).getByText("Untracked")).toBeInTheDocument();
    expect(within(drawer).getByText("No service interval")).toBeInTheDocument();
    expect(within(drawer).queryByText(/Last serviced/)).not.toBeInTheDocument();
    // Untracked components keep their history and can be tagged on a record,
    // but they have no status to repair and no interval to tune.
    expect(within(drawer).getByRole("button", { name: "Log service" })).toBeInTheDocument();
    expect(within(drawer).queryByRole("button", { name: "Report a problem" })).not.toBeInTheDocument();
    expect(within(drawer).queryByRole("link", { name: "Edit interval" })).not.toBeInTheDocument();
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
    renderDrawer(trackedComponent());

    expect(screen.getByRole("link", { name: "View all in history" })).toHaveAttribute(
      "href",
      "/history?component=tires",
    );
  });

  it("offers Log service, Report a problem and an interval link for a tracked component", () => {
    renderDrawer(trackedComponent());

    const drawer = screen.getByRole("region", { name: "Tires and wheels" });

    expect(within(drawer).getByRole("button", { name: "Log service" })).toBeInTheDocument();
    expect(within(drawer).getByRole("button", { name: "Report a problem" })).toBeInTheDocument();
    // US-10: intervals are tuned on Settings, at the control for this component.
    expect(within(drawer).getByRole("link", { name: "Edit interval" })).toHaveAttribute(
      "href",
      "/settings#interval-tires",
    );
  });

  it("logs service for this component through the shared form", async () => {
    renderDrawer(trackedComponent());

    fireEvent.click(screen.getByRole("button", { name: "Log service" }));

    const dialog = await screen.findByRole("dialog", { name: "Log service" });

    expect(await within(dialog).findByLabelText("Tires and wheels")).toBeChecked();
    expect(within(dialog).getByLabelText("Engine oil")).not.toBeChecked();
    // The drawer knows the car's mileage, so the form opens at today's reading.
    expect(within(dialog).getByLabelText("Mileage (mi)")).toHaveValue(52_300);
  });

  it("closes with the button and with Escape", () => {
    const { onClose } = renderDrawer(trackedComponent());

    fireEvent.click(screen.getByRole("button", { name: "Close component details" }));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("leaves an Escape already handled by an open dialog to that dialog", () => {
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

  it("slides in from the anchored edge and cleans the tween up on unmount", () => {
    stubMotion({ reduced: false, wide: true });

    const { unmount } = renderDrawer(trackedComponent());
    const drawer = screen.getByRole("region", { name: "Tires and wheels" });

    expect(gsap.getTweensOf(drawer)).not.toHaveLength(0);

    unmount();

    expect(gsap.getTweensOf(drawer)).toHaveLength(0);
  });

  it("opens in place under reduced motion", () => {
    stubMotion({ reduced: true, wide: true });

    renderDrawer(trackedComponent());

    const drawer = screen.getByRole("region", { name: "Tires and wheels" });

    expect(gsap.getTweensOf(drawer)).toHaveLength(0);
  });
});
