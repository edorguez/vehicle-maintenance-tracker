import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { gsap } from "gsap";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deleteProblem, reportProblem } from "@/features/garage/drawer/issue-api";
import { loadHealth } from "@/features/garage/health-api";
import { loadComponentHistory } from "@/features/garage/history";
import { useGarageStore } from "@/features/garage/store";
import { createRecord, loadCatalog } from "@/features/history/api";
import type {
  ComponentHealthResponse,
  HealthResponse,
  IssueResponse,
} from "@/lib/api-client";
import { useServiceSavedStore } from "@/lib/service-saved";
import GaragePage from "./page";

// globals.css is not loaded in jsdom, so give the document the DESIGN.md tokens
// that the service-saved colour tween reads with readToken().
const tokenStyle = document.createElement("style");
tokenStyle.textContent =
  ":root{--color-good:#3DDC97;--color-soon:#FFC145;--color-alert:#FF6B6B;--color-unknown:#8696A3;--color-scan:#6FD6F2;}";
document.head.append(tokenStyle);

// The 3D stage is client-only and needs WebGL, so the page's contract with it
// is the props it passes: the health it renders and whether this visit enters.
vi.mock("next/dynamic", () => ({
  default:
    () =>
    ({ components, entrance }: { components: unknown; entrance: boolean }) => (
      <p
        data-testid="car-stage"
        data-entrance={String(entrance)}
        data-has-health={String(components !== null)}
      >
        3D car
      </p>
    ),
}));

vi.mock("@/features/garage/health-api", () => ({
  loadHealth: vi.fn(),
}));

vi.mock("@/features/garage/history", () => ({
  loadComponentHistory: vi.fn(),
}));

vi.mock("@/features/garage/drawer/issue-api", () => ({
  reportProblem: vi.fn(),
  deleteProblem: vi.fn(),
}));

// The drawer's Log service action opens the shared form from the history feature.
vi.mock("@/features/history/api", () => ({
  createRecord: vi.fn(),
  updateRecord: vi.fn(),
  loadCatalog: vi.fn(),
}));

const loadHealthMock = vi.mocked(loadHealth);
const loadHistoryMock = vi.mocked(loadComponentHistory);
const reportProblemMock = vi.mocked(reportProblem);
const deleteProblemMock = vi.mocked(deleteProblem);
const createRecordMock = vi.mocked(createRecord);
const loadCatalogMock = vi.mocked(loadCatalog);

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

const tiresIssue: IssueResponse = {
  id: "019b0000-0000-7000-8000-000000000010",
  componentKey: "tires",
  note: "Vibration at highway speed",
  reportedOn: "2026-12-04",
  createdAt: "2026-12-04T16:10:00Z",
};

/** The same car once an issue, or a saved service, has changed the tires. */
function healthWithTires(tires: ComponentHealthResponse, attention: HealthResponse["attention"]): HealthResponse {
  return {
    ...health,
    components: health.components.map((item) => (item.key === "tires" ? tires : item)),
    attention,
  };
}

const reportedHealth = healthWithTires(
  { ...component("tires", "Tires and wheels", "part", "NeedsRepair", 0), openIssue: tiresIssue },
  [
    { kind: "component", key: "brakes", label: "Brakes", status: "NeedsRepair" },
    { kind: "component", key: "tires", label: "Tires and wheels", status: "NeedsRepair" },
  ],
);

const servicedHealth = healthWithTires(
  {
    ...component("tires", "Tires and wheels", "part", "Good", 1),
    lastServicedOn: "2026-12-10",
    lastServicedMileage: 52_300,
    dueOn: "2027-06-10",
    dueAtMileage: 58_300,
  },
  [{ kind: "component", key: "brakes", label: "Brakes", status: "NeedsRepair" }],
);

const catalog = [
  {
    key: "tires",
    name: "Tires and wheels",
    group: "part",
    defaultIntervalMiles: 6_000,
    defaultIntervalMonths: 6,
  },
  {
    key: "brakes",
    name: "Brakes",
    group: "part",
    defaultIntervalMiles: 30_000,
    defaultIntervalMonths: 36,
  },
];

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

  return render(
    <QueryClientProvider client={client}>
      <GaragePage />
    </QueryClientProvider>,
  );
}

const nativeMatchMedia = window.matchMedia;

afterEach(() => {
  window.matchMedia = nativeMatchMedia;
});

/** gsap.matchMedia asks for both queries; answer each one consistently. */
function stubDecidedMotion(reduced: boolean) {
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

async function firstRow(container: HTMLElement): Promise<Element> {
  await screen.findByRole("region", { name: "Components" });

  return waitFor(() => {
    const row = container.querySelector("[data-entrance-row]");

    expect(row).not.toBeNull();

    return row as Element;
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  // A test is a fresh browser session unless it says otherwise.
  window.sessionStorage.clear();
  useGarageStore.setState({ selectedKey: null, hoveredKey: null, mode: "parts" });
  useServiceSavedStore.setState({ signal: null, sequence: 0 });
  loadHealthMock.mockResolvedValue(health);
  loadHistoryMock.mockResolvedValue({ items: [], total: 0 });
  loadCatalogMock.mockResolvedValue(catalog);
  reportProblemMock.mockResolvedValue({ ok: true, issue: tiresIssue });
  deleteProblemMock.mockResolvedValue({ ok: true });
  createRecordMock.mockResolvedValue({
    ok: true,
    record: {
      id: "019b0000-0000-7000-8000-000000000020",
      performedOn: "2026-12-10",
      mileage: 52_300,
      title: "Tire replacement",
      category: "Repair",
      cost: 0,
      shop: null,
      notes: null,
      componentKeys: ["tires"],
      createdAt: "2026-12-10T18:00:00Z",
      updatedAt: "2026-12-10T18:00:00Z",
    },
  });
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

  it("turns the part Needs repair in the drawer, the list and the rail after a report", async () => {
    loadHealthMock
      .mockResolvedValueOnce(health)
      .mockResolvedValueOnce(reportedHealth);

    renderPage();

    const panel = await screen.findByRole("region", { name: "Components" });
    fireEvent.click(await within(panel).findByRole("button", { name: /Tires and wheels/ }));

    const drawer = await screen.findByRole("region", { name: "Tires and wheels" });

    fireEvent.click(within(drawer).getByRole("button", { name: "Report a problem" }));

    const report = await screen.findByRole("dialog", { name: "Report a problem" });
    fireEvent.change(within(report).getByLabelText("What is wrong?"), {
      target: { value: "Vibration at highway speed" },
    });
    fireEvent.click(within(report).getByRole("button", { name: "Report problem" }));

    // Health is read again, not reloaded: the same three surfaces repaint.
    expect(await within(drawer).findByText("Open problem")).toBeInTheDocument();
    expect(reportProblemMock).toHaveBeenCalledWith("tires", "Vibration at highway speed");
    await waitFor(() => {
      expect(loadHealthMock).toHaveBeenCalledTimes(2);
    });

    const tiresRow = await within(panel).findByRole("button", { name: /Tires and wheels/ });
    const rail = screen.getByRole("complementary", { name: "Needs attention" });

    expect(within(drawer).getByText("Needs repair")).toBeInTheDocument();
    expect(within(drawer).getByText("Vibration at highway speed")).toBeInTheDocument();
    expect(within(tiresRow).getByText("Needs repair")).toBeInTheDocument();
    expect(within(rail).getByRole("button", { name: /Tires and wheels/ })).toBeInTheDocument();
  });

  it("returns the part to its service status once the open report is deleted", async () => {
    loadHealthMock
      .mockResolvedValueOnce(reportedHealth)
      .mockResolvedValueOnce(health);

    renderPage();

    const panel = await screen.findByRole("region", { name: "Components" });
    fireEvent.click(await within(panel).findByRole("button", { name: /Tires and wheels/ }));

    const drawer = await screen.findByRole("region", { name: "Tires and wheels" });

    expect(within(drawer).getByText("Open problem")).toBeInTheDocument();

    fireEvent.click(within(drawer).getByRole("button", { name: "Delete report" }));

    const confirm = await screen.findByRole("dialog", {
      name: "Delete this problem report?",
    });
    fireEvent.click(within(confirm).getByRole("button", { name: "Delete report" }));

    expect(deleteProblemMock).toHaveBeenCalledWith(tiresIssue.id);
    await waitFor(() => {
      expect(loadHealthMock).toHaveBeenCalledTimes(2);
    });

    const rail = screen.getByRole("complementary", { name: "Needs attention" });

    expect(within(drawer).getByText("Overdue")).toBeInTheDocument();
    expect(within(drawer).queryByText("Open problem")).not.toBeInTheDocument();
    // Back to its service history: overdue on time, not Needs repair.
    expect(within(rail).getByRole("button", { name: /Tires and wheels/ })).toBeInTheDocument();
  });

  it("repaints the drawer, the list and the rail from the saved service, without a reload", async () => {
    loadHealthMock
      .mockResolvedValueOnce(health)
      .mockResolvedValueOnce(servicedHealth);

    renderPage();

    const panel = await screen.findByRole("region", { name: "Components" });
    fireEvent.click(await within(panel).findByRole("button", { name: /Tires and wheels/ }));

    const drawer = await screen.findByRole("region", { name: "Tires and wheels" });

    fireEvent.click(within(drawer).getByRole("button", { name: "Log service" }));

    const form = await screen.findByRole("dialog", { name: "Log service" });
    fireEvent.change(within(form).getByLabelText("Title"), {
      target: { value: "Tire replacement" },
    });
    fireEvent.click(within(form).getByRole("button", { name: "Save service" }));

    await waitFor(() => {
      expect(createRecordMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Tire replacement",
          mileage: 52_300,
          componentKeys: ["tires"],
        }),
      );
    });
    await waitFor(() => {
      expect(loadHealthMock).toHaveBeenCalledTimes(2);
    });

    const tiresRow = await within(panel).findByRole("button", { name: /Tires and wheels/ });
    const rail = screen.getByRole("complementary", { name: "Needs attention" });

    // The drawer stays open on the same component and now shows the new status.
    expect(within(drawer).getByText("Good")).toBeInTheDocument();
    expect(drawer.textContent).toContain("Dec 10, 2026");
    expect(within(tiresRow).getByText("Good")).toBeInTheDocument();
    expect(within(rail).queryByRole("button", { name: /Tires and wheels/ })).not.toBeInTheDocument();
    expect(within(rail).getByRole("button", { name: /Brakes/ })).toBeInTheDocument();
  });

  it("staggers the rows and fills the bars on the first visit, and any input skips it", async () => {
    const { container } = renderPage();

    expect(screen.getByTestId("car-stage")).toHaveAttribute("data-entrance", "true");

    const row = await firstRow(container);
    const bar = container.querySelector('[data-entrance-bar="x"]') as Element;

    expect(gsap.getTweensOf(row)).not.toHaveLength(0);
    expect(gsap.getTweensOf(bar)).not.toHaveLength(0);

    // DESIGN.md: skippable by any input, and never blocking it.
    fireEvent.keyDown(window);

    expect(gsap.getTweensOf(row)).toHaveLength(0);
    expect(row).toHaveStyle({ opacity: "1" });
  });

  it("fills the fluid gauges when the panel opens in Fluids mode", async () => {
    useGarageStore.setState({ mode: "fluids" });

    const { container } = renderPage();

    await screen.findByRole("radio", { name: "Fluids" });

    const gauge = await waitFor(() => {
      const bar = container.querySelector('[data-entrance-bar="y"]');

      expect(bar).not.toBeNull();

      return bar as Element;
    });

    expect(gsap.getTweensOf(gauge)).not.toHaveLength(0);
  });

  it("plays once per session and shows the finished garage on the next visit", async () => {
    const first = renderPage();
    const row = await firstRow(first.container);

    expect(gsap.getTweensOf(row)).not.toHaveLength(0);

    first.unmount();

    const second = renderPage();

    expect(screen.getByTestId("car-stage")).toHaveAttribute("data-entrance", "false");
    expect(gsap.getTweensOf(await firstRow(second.container))).toHaveLength(0);
  });

  it("skips every transition when reduced motion is requested", async () => {
    stubDecidedMotion(true);

    const { container } = renderPage();

    expect(screen.getByTestId("car-stage")).toHaveAttribute("data-entrance", "false");

    const row = await firstRow(container);

    expect(gsap.getTweensOf(row)).toHaveLength(0);
    expect(row).toHaveStyle({ opacity: "1" });
  });

  it("cancels the entrance tweens when the route leaves the garage", async () => {
    const { container, unmount } = renderPage();
    const row = await firstRow(container);

    expect(gsap.getTweensOf(row)).not.toHaveLength(0);

    unmount();

    expect(gsap.getTweensOf(row)).toHaveLength(0);
  });

  it("keeps the list operable while the entrance is still playing", async () => {
    const { container } = renderPage();
    const panel = await screen.findByRole("region", { name: "Components" });
    const row = await firstRow(container);

    // The entrance tweens are live, yet a click still opens the drawer.
    expect(gsap.getTweensOf(row)).not.toHaveLength(0);
    expect(container.querySelector("[data-entrance-scan]")).toHaveClass(
      "pointer-events-none",
    );

    const brakes = await within(panel).findByRole("button", { name: /Brakes/ });
    fireEvent.click(brakes);

    expect(useGarageStore.getState().selectedKey).toBe("brakes");
    expect(await screen.findByRole("region", { name: "Brakes" })).toBeInTheDocument();
  });

  it("releases the saved bar colour and cleans the moment up when the route leaves", async () => {
    loadHealthMock.mockResolvedValueOnce(health).mockResolvedValueOnce(servicedHealth);

    const { container, unmount } = renderPage();
    const panel = await screen.findByRole("region", { name: "Components" });

    fireEvent.click(await within(panel).findByRole("button", { name: /Tires and wheels/ }));

    const drawer = await screen.findByRole("region", { name: "Tires and wheels" });
    fireEvent.click(within(drawer).getByRole("button", { name: "Log service" }));

    const form = await screen.findByRole("dialog", { name: "Log service" });
    fireEvent.change(within(form).getByLabelText("Title"), {
      target: { value: "Tire replacement" },
    });
    fireEvent.click(within(form).getByRole("button", { name: "Save service" }));

    await waitFor(() => {
      expect(loadHealthMock).toHaveBeenCalledTimes(2);
    });

    const bar = container.querySelector('[data-component-bar="tires"]') as HTMLElement;
    const scan = container.querySelector("[data-entrance-scan]") as HTMLElement;

    // While the moment runs it paints the old tone inline...
    await waitFor(() => {
      expect(bar.style.backgroundColor).not.toBe("");
    });

    // ...and releases it at the end, so the semantic class owns the colour
    // again for a later odometer or interval change.
    const colourTween = gsap
      .getTweensOf(bar)
      .find((tween) => "backgroundColor" in (tween.vars ?? {}));

    expect(colourTween).toBeDefined();
    colourTween?.progress(1);
    expect(bar.style.backgroundColor).toBe("");

    unmount();

    expect(gsap.getTweensOf(bar)).toHaveLength(0);
    expect(gsap.getTweensOf(scan)).toHaveLength(0);
  });
});
