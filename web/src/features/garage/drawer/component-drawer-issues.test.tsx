import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ComponentHealthResponse, IssueResponse } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import { loadComponentHistory } from "../history";
import { ComponentDrawer } from "./component-drawer";
import { deleteProblem, reportProblem } from "./issue-api";

vi.mock("../history", () => ({
  loadComponentHistory: vi.fn(),
}));

vi.mock("./issue-api", () => ({
  reportProblem: vi.fn(),
  deleteProblem: vi.fn(),
}));

// The drawer always mounts the shared Log service dialog, which reads the
// catalog and writes through the history API. Neither is the subject here.
vi.mock("@/features/history/api", () => ({
  createRecord: vi.fn(),
  updateRecord: vi.fn(),
  loadCatalog: vi.fn(),
}));

const loadHistoryMock = vi.mocked(loadComponentHistory);
const reportProblemMock = vi.mocked(reportProblem);
const deleteProblemMock = vi.mocked(deleteProblem);

const openIssue: IssueResponse = {
  id: "019b0000-0000-7000-8000-000000000010",
  componentKey: "tires",
  note: "Vibration at highway speed",
  reportedOn: "2026-12-04",
  createdAt: "2026-12-04T16:10:00Z",
};

function component(overrides: Partial<ComponentHealthResponse> = {}): ComponentHealthResponse {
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

function renderDrawer(health: ComponentHealthResponse) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

  function view(component: ComponentHealthResponse) {
    return (
      <QueryClientProvider client={client}>
        <ComponentDrawer component={component} currentMileage={52_300} onClose={vi.fn()} />
      </QueryClientProvider>
    );
  }

  const { rerender } = render(view(health));

  // Stands in for the health refetch that follows a report or a delete.
  return { client, rerender: (next: ComponentHealthResponse) => rerender(view(next)) };
}

async function openReportDialog() {
  fireEvent.click(screen.getByRole("button", { name: "Report a problem" }));

  return screen.findByRole("dialog", { name: "Report a problem" });
}

beforeEach(() => {
  vi.clearAllMocks();
  loadHistoryMock.mockResolvedValue({ items: [], total: 0 });
  reportProblemMock.mockResolvedValue({
    ok: true,
    issue: openIssue,
  });
  deleteProblemMock.mockResolvedValue({ ok: true });
});

describe("ComponentDrawer problem reports", () => {
  it("reports the typed problem and refreshes health so the part turns Needs repair", async () => {
    const { client, rerender } = renderDrawer(component());
    const invalidate = vi.spyOn(client, "invalidateQueries");

    const dialog = await openReportDialog();
    fireEvent.change(within(dialog).getByLabelText("What is wrong?"), {
      target: { value: "  Vibration at highway speed " },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Report problem" }));

    await waitFor(() => {
      expect(reportProblemMock).toHaveBeenCalledWith("tires", "Vibration at highway speed");
    });
    // Health is calculated on read, so the drawer asks for it again instead of
    // flipping the status locally.
    await waitFor(() => {
      expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.health });
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    rerender(component({ status: "NeedsRepair", openIssue }));

    const updates = screen.getByRole("status", { name: "Component status updates" });

    expect(updates).toHaveTextContent("Tires and wheels is now marked as needing repair.");

    // Once a service clears the problem the confirmation must stop claiming it.
    rerender(component({ status: "Good" }));

    expect(updates).toHaveTextContent("");
    expect(updates.textContent).toBe("");
  });

  it("refuses to report a problem without a description", async () => {
    renderDrawer(component());

    const dialog = await openReportDialog();
    fireEvent.click(within(dialog).getByRole("button", { name: "Report problem" }));

    expect(
      await within(dialog).findByText("Describe the problem so it can be acted on."),
    ).toBeInTheDocument();
    expect(reportProblemMock).not.toHaveBeenCalled();
  });

  it("keeps the dialog open and explains an API refusal", async () => {
    reportProblemMock.mockResolvedValue({
      ok: false,
      problem: {
        message: "This component already has an open problem.",
        fieldErrors: {},
      },
    });
    renderDrawer(component());

    const dialog = await openReportDialog();
    fireEvent.change(within(dialog).getByLabelText("What is wrong?"), {
      target: { value: "Vibration at highway speed" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Report problem" }));

    expect(
      await within(dialog).findByText("This component already has an open problem."),
    ).toBeInTheDocument();
    expect(dialog).toBeInTheDocument();
  });

  it("shows the open problem with its note and reported day, and no report action", async () => {
    renderDrawer(component({ status: "NeedsRepair", openIssue }));

    const drawer = screen.getByRole("region", { name: "Tires and wheels" });

    expect(within(drawer).getByText("Open problem")).toBeInTheDocument();
    expect(within(drawer).getByText("Vibration at highway speed")).toBeInTheDocument();
    expect(within(drawer).getByText("Reported Dec 4, 2026")).toBeInTheDocument();
    // One open problem per component (docs/domain.md), so pressing again would 409.
    expect(within(drawer).queryByRole("button", { name: "Report a problem" })).not.toBeInTheDocument();
    expect(within(drawer).getByRole("button", { name: "Delete report" })).toBeInTheDocument();
  });

  it("deletes the open problem after confirmation and refreshes health", async () => {
    const { client, rerender } = renderDrawer(component({ status: "NeedsRepair", openIssue }));
    const invalidate = vi.spyOn(client, "invalidateQueries");

    fireEvent.click(screen.getByRole("button", { name: "Delete report" }));

    const dialog = await screen.findByRole("dialog", {
      name: "Delete this problem report?",
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete report" }));

    await waitFor(() => {
      expect(deleteProblemMock).toHaveBeenCalledWith(openIssue.id);
    });
    await waitFor(() => {
      expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.health });
    });

    rerender(component({ status: "Overdue" }));

    expect(
      screen.getByRole("status", { name: "Component status updates" }),
    ).toHaveTextContent("The problem report for Tires and wheels was deleted.");
  });

  it("keeps the report and explains a failed delete", async () => {
    deleteProblemMock.mockResolvedValue({
      ok: false,
      problem: { message: "The problem report no longer exists.", fieldErrors: {} },
    });
    renderDrawer(component({ status: "NeedsRepair", openIssue }));

    fireEvent.click(screen.getByRole("button", { name: "Delete report" }));

    const dialog = await screen.findByRole("dialog", {
      name: "Delete this problem report?",
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete report" }));

    expect(
      await within(dialog).findByText("The problem report no longer exists."),
    ).toBeInTheDocument();
    expect(dialog).toBeInTheDocument();
  });

  it("keeps the report when the confirmation is cancelled", async () => {
    renderDrawer(component({ status: "NeedsRepair", openIssue }));

    fireEvent.click(screen.getByRole("button", { name: "Delete report" }));

    const dialog = await screen.findByRole("dialog", {
      name: "Delete this problem report?",
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Keep report" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(deleteProblemMock).not.toHaveBeenCalled();
  });
});
