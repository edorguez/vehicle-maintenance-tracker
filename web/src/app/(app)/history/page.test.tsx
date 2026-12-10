import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { gsap } from "gsap";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteRecord, loadRecords } from "@/features/history/api";
import type { ServiceRecordResponse } from "@/lib/api-client";
import { RECORD_MUTATION_KEYS } from "@/lib/query-keys";
import HistoryPage from "./page";

const navigation = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
const search = vi.hoisted(() => ({ value: "" }));

vi.mock("next/navigation", () => ({
  useRouter: () => navigation,
  usePathname: () => "/history",
  useSearchParams: () => new URLSearchParams(search.value),
}));

vi.mock("@/features/history/api", () => ({
  loadRecords: vi.fn(),
  deleteRecord: vi.fn(),
}));

// The real form is covered by its own tests; here it only proves the wiring.
vi.mock("@/features/history/log-service-form", () => ({
  LogServiceForm: ({ open, record }: { open: boolean; record?: ServiceRecordResponse }) =>
    open ? (
      <div role="dialog" aria-label="Log service">
        {record ? `Editing ${record.title}` : "Logging a new service"}
      </div>
    ) : null,
}));

const loadRecordsMock = vi.mocked(loadRecords);
const deleteRecordMock = vi.mocked(deleteRecord);

const tires = {
  id: "019b0000-0000-7000-8000-000000000010",
  performedOn: "2026-12-08",
  mileage: 52_300,
  title: "Tire replacement",
  category: "Repair",
  cost: 540,
  shop: "Main Street Tire",
  notes: "",
  componentKeys: ["tires"],
  createdAt: "2026-12-08T17:00:00Z",
  updatedAt: "2026-12-08T17:00:00Z",
};

const oil = {
  ...tires,
  id: "019b0000-0000-7000-8000-000000000011",
  performedOn: "2026-09-02",
  mileage: 48_100,
  title: "Oil change",
  category: "Maintenance",
  cost: 79.5,
  shop: null,
  componentKeys: ["engine-oil"],
};

function pageOf(items = [tires, oil], total = items.length) {
  return { items, page: 1, pageSize: 20, total };
}

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

  const view = render(
    <QueryClientProvider client={client}>
      <HistoryPage />
    </QueryClientProvider>,
  );

  return { client, ...view };
}

beforeEach(() => {
  vi.clearAllMocks();
  search.value = "";
  loadRecordsMock.mockResolvedValue(pageOf());
});

describe("HistoryPage", () => {
  it("lists records newest first with date, title, category, mileage, cost and components", async () => {
    renderPage();

    const timeline = await screen.findByRole("region", { name: "Service records" });

    expect(within(timeline).getByRole("heading", { name: "Tire replacement" })).toBeInTheDocument();
    expect(within(timeline).getByText("Dec 8, 2026")).toBeInTheDocument();
    expect(within(timeline).getByText("Repair")).toBeInTheDocument();
    expect(within(timeline).getByText("52,300 mi")).toBeInTheDocument();
    expect(within(timeline).getByText("$540.00")).toBeInTheDocument();
    expect(within(timeline).getByText("Tires and wheels")).toBeInTheDocument();
    expect(within(timeline).getByText("2 records, newest first.")).toBeInTheDocument();

    const titles = within(timeline)
      .getAllByRole("heading", { level: 2 })
      .map((node) => node.textContent);

    expect(titles).toEqual(["Tire replacement", "Oil change"]);
  });

  it("asks the API for the filters that are in the URL", async () => {
    search.value = "component=tires&category=Repair&from=2026-01-01&to=2026-12-31";

    renderPage();

    await waitFor(() => {
      expect(loadRecordsMock).toHaveBeenCalledWith({
        component: "tires",
        category: "Repair",
        from: "2026-01-01",
        to: "2026-12-31",
        page: 1,
      });
    });

    expect(screen.getByLabelText("Component")).toHaveValue("tires");
    expect(screen.getByLabelText("Category")).toHaveValue("Repair");
    expect(screen.getByLabelText("From")).toHaveValue("2026-01-01");
    expect(screen.getByLabelText("To")).toHaveValue("2026-12-31");
  });

  it("writes a filter change to the URL so a reload keeps it", async () => {
    renderPage();

    fireEvent.change(await screen.findByLabelText("Component"), {
      target: { value: "tires" },
    });

    expect(navigation.replace).toHaveBeenCalledWith("/history?component=tires");
  });

  it("fades and rises the timeline when the filter or page changes", async () => {
    const { client, rerender } = renderPage();

    const timeline = await screen.findByRole("region", { name: "Service records" });
    const wrapper = timeline.parentElement as HTMLElement;
    const before = gsap.getTweensOf(wrapper)[0];

    // The URL is the list state, so a filter or page change is a new query string.
    search.value = "category=Repair";
    rerender(
      <QueryClientProvider client={client}>
        <HistoryPage />
      </QueryClientProvider>,
    );

    const after = gsap.getTweensOf(wrapper)[0];

    expect(after).toBeDefined();
    expect(after).not.toBe(before);
  });

  it("drops the page number when a filter changes", async () => {
    search.value = "page=3";

    renderPage();

    fireEvent.change(await screen.findByLabelText("Category"), {
      target: { value: "Inspection" },
    });

    expect(navigation.replace).toHaveBeenCalledWith("/history?category=Inspection");
  });

  it("clears every filter", async () => {
    search.value = "component=tires&category=Repair&page=2";

    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Clear filters" }));

    expect(navigation.replace).toHaveBeenCalledWith("/history");
  });

  it("explains a reversed date range instead of sending it to the API", async () => {
    search.value = "from=2026-12-31&to=2026-01-01";

    renderPage();

    expect(
      await screen.findByText("The start date must be on or before the end date."),
    ).toBeInTheDocument();
    expect(loadRecordsMock).not.toHaveBeenCalled();
  });

  it("shows a loading state while the page is on its way", async () => {
    loadRecordsMock.mockReturnValue(new Promise(() => {}));

    renderPage();

    expect(screen.getByRole("status")).toHaveTextContent("Loading history");
  });

  it("prompts a first service when there is no history", async () => {
    loadRecordsMock.mockResolvedValue(pageOf([], 0));

    renderPage();

    expect(await screen.findByText("No service records yet.")).toBeInTheDocument();
    expect(screen.getByText(/Log your first service/)).toBeInTheDocument();
  });

  it("shows the problem and retries the request", async () => {
    loadRecordsMock.mockRejectedValueOnce(new Error("The API is unavailable."));

    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent("The API is unavailable.");

    loadRecordsMock.mockResolvedValueOnce(pageOf());
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(
      await screen.findByRole("heading", { name: "Tire replacement" }),
    ).toBeInTheDocument();
  });

  it("pages forward without losing the filters", async () => {
    search.value = "component=tires";
    loadRecordsMock.mockResolvedValue(pageOf([tires], 45));

    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Next page" }));

    expect(navigation.replace).toHaveBeenCalledWith("/history?component=tires&page=2");
  });

  it("disables previous on the first page and next on the last page", async () => {
    renderPage();

    expect(await screen.findByRole("button", { name: "Previous page" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
  });

  it("opens the log-service form for an existing record to edit it", async () => {
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Edit Tire replacement" }));

    const form = await screen.findByRole("dialog", { name: "Log service" });

    expect(within(form).getByText("Editing Tire replacement")).toBeInTheDocument();
  });

  it("says the filters matched nothing instead of claiming the history is empty", async () => {
    search.value = "category=Inspection";
    loadRecordsMock.mockResolvedValue(pageOf([], 0));

    renderPage();

    expect(
      await screen.findByText("No records match these filters."),
    ).toBeInTheDocument();
    expect(screen.queryByText("No service records yet.")).not.toBeInTheDocument();
  });

  it("explains a page past the end and offers the way back", async () => {
    search.value = "page=3";
    loadRecordsMock.mockResolvedValue({
      items: [],
      page: 3,
      pageSize: 20,
      total: 21,
    });

    renderPage();

    expect(await screen.findByText("That page is empty.")).toBeInTheDocument();
    expect(screen.getByText("The history ends on page 2.")).toBeInTheDocument();
    expect(screen.queryByText(/Page 3 of/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Back to page 1" }));

    expect(navigation.replace).toHaveBeenCalledWith("/history");
  });

  it("asks for confirmation before deleting and keeps the record when cancelled", async () => {
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Delete Tire replacement" }));

    const dialog = await screen.findByRole("dialog", { name: "Delete this record?" });

    expect(within(dialog).getByText(/Tire replacement/)).toBeInTheDocument();
    expect(within(dialog).getByText(/cannot be undone/i)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog", { name: "Delete this record?" })).not.toBeInTheDocument();
    expect(deleteRecordMock).not.toHaveBeenCalled();
  });

  it("deletes the record, refreshes every derived view and moves focus to the heading", async () => {
    deleteRecordMock.mockResolvedValue({ ok: true });
    loadRecordsMock.mockResolvedValueOnce(pageOf());

    const { client } = renderPage();
    const invalidate = vi.spyOn(client, "invalidateQueries");

    fireEvent.click(await screen.findByRole("button", { name: "Delete Tire replacement" }));

    loadRecordsMock.mockResolvedValueOnce(pageOf([oil], 1));

    fireEvent.click(
      within(await screen.findByRole("dialog", { name: "Delete this record?" })).getByRole(
        "button",
        { name: "Delete record" },
      ),
    );

    await waitFor(() => {
      expect(deleteRecordMock).toHaveBeenCalledWith(tires.id);
    });

    // The removed row is gone, not just refetched.
    await waitFor(() => {
      expect(
        screen.queryByRole("heading", { name: "Tire replacement" }),
      ).not.toBeInTheDocument();
    });
    expect(
      screen.getByRole("heading", { name: "Oil change" }),
    ).toBeInTheDocument();
    expect(screen.getByText("1 record, newest first.")).toBeInTheDocument();

    RECORD_MUTATION_KEYS.forEach((key) => {
      expect(invalidate).toHaveBeenCalledWith({ queryKey: key });
    });
    expect(
      screen.queryByRole("dialog", { name: "Delete this record?" }),
    ).not.toBeInTheDocument();

    // The trigger button is unmounted, so focus must not fall back to the body.
    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1, name: "History" })).toHaveFocus();
    });
    expect(screen.getByText("Record deleted.")).toBeInTheDocument();
  });

  it("keeps the dialog open and explains a failed delete", async () => {
    deleteRecordMock.mockResolvedValue({
      ok: false,
      problem: { message: "The record is already gone.", fieldErrors: {} },
    });

    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Delete Tire replacement" }));
    fireEvent.click(
      within(await screen.findByRole("dialog", { name: "Delete this record?" })).getByRole(
        "button",
        { name: "Delete record" },
      ),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("The record is already gone.");
    expect(screen.getByRole("dialog", { name: "Delete this record?" })).toBeInTheDocument();
    expect(loadRecordsMock).toHaveBeenCalledTimes(1);
  });
});
