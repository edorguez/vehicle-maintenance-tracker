import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RenewalResponse } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import {
  createRenewalRecord,
  deleteRenewalRecord,
  loadRenewals,
  updateRenewalRecord,
} from "@/features/paperwork/api";
import PaperworkPage from "./page";

vi.mock("@/features/paperwork/api", () => ({
  loadRenewals: vi.fn(),
  createRenewalRecord: vi.fn(),
  updateRenewalRecord: vi.fn(),
  deleteRenewalRecord: vi.fn(),
}));

const loadRenewalsMock = vi.mocked(loadRenewals);
const createRenewalRecordMock = vi.mocked(createRenewalRecord);
const updateRenewalRecordMock = vi.mocked(updateRenewalRecord);
const deleteRenewalRecordMock = vi.mocked(deleteRenewalRecord);

const inspection: RenewalResponse = {
  id: "019b0000-0000-7000-8000-000000000021",
  type: "Inspection",
  provider: null,
  expiresOn: "2026-11-30",
  cost: null,
  notes: null,
  status: "Overdue",
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
};

const insurance: RenewalResponse = {
  id: "019b0000-0000-7000-8000-000000000022",
  type: "Insurance",
  provider: "Example Mutual",
  expiresOn: "2026-12-31",
  cost: 720,
  notes: "Policy 123",
  status: "DueSoon",
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
};

const registration: RenewalResponse = {
  id: "019b0000-0000-7000-8000-000000000023",
  type: "Registration",
  provider: "State DMV",
  expiresOn: "2027-07-07",
  cost: 60,
  notes: null,
  status: "Good",
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
};

/** A second policy of the same type: its button name must still be unique. */
const secondInsurance: RenewalResponse = {
  id: "019b0000-0000-7000-8000-000000000024",
  type: "Insurance",
  provider: "Second Mutual",
  expiresOn: "2027-01-31",
  cost: 410,
  notes: null,
  status: "Good",
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
};

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

  render(
    <QueryClientProvider client={client}>
      <PaperworkPage />
    </QueryClientProvider>,
  );

  return { client };
}

beforeEach(() => {
  vi.clearAllMocks();
  loadRenewalsMock.mockResolvedValue([inspection, insurance, registration]);
  createRenewalRecordMock.mockResolvedValue({ ok: true, renewal: insurance });
  updateRenewalRecordMock.mockResolvedValue({ ok: true, renewal: insurance });
  deleteRenewalRecordMock.mockResolvedValue({ ok: true });
});

describe("PaperworkPage", () => {
  it("lists every renewal in API order with its status, date and cost", async () => {
    renderPage();

    const table = await screen.findByRole("table");

    expect(within(table).getByText("Inspection")).toBeInTheDocument();
    expect(within(table).getByText("Insurance")).toBeInTheDocument();
    expect(within(table).getByText("Registration")).toBeInTheDocument();

    // Status is symbol, text and colour, never colour alone (DESIGN.md).
    expect(within(table).getByText("Overdue")).toBeInTheDocument();
    expect(within(table).getByText("Due soon")).toBeInTheDocument();
    expect(within(table).getByText("Good")).toBeInTheDocument();
    // The symbol carries its meaning colour through the labelled status wrapper.
    expect(within(table).getByText("■").parentElement).toHaveClass("text-alert");

    expect(within(table).getByText("Nov 30, 2026")).toBeInTheDocument();
    expect(within(table).getByText("$720.00")).toBeInTheDocument();
    // An optional cost that was never set reads as absent, not as $0.00.
    expect(within(table).getAllByText("—").length).toBeGreaterThan(0);
  });

  it("explains the empty state instead of showing a bare table", async () => {
    loadRenewalsMock.mockResolvedValue([]);

    renderPage();

    expect(await screen.findByText(/No paperwork yet\./)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("waits for the list before claiming there is no paperwork", async () => {
    loadRenewalsMock.mockReturnValue(new Promise(() => {}));

    renderPage();

    expect(await screen.findByText("Loading paperwork…")).toBeInTheDocument();
    expect(screen.queryByText(/No paperwork yet\./)).not.toBeInTheDocument();
  });

  it("shows the load failure with a retry that reloads the list", async () => {
    loadRenewalsMock.mockRejectedValueOnce(new Error("The API is unavailable."));

    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent("The API is unavailable.");

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("table")).toBeInTheDocument();
    expect(loadRenewalsMock).toHaveBeenCalledTimes(2);
  });

  it("adds a renewal and refreshes paperwork and Needs attention", async () => {
    const { client } = renderPage();
    const invalidate = vi.spyOn(client, "invalidateQueries");

    await screen.findByRole("table");
    fireEvent.click(screen.getByRole("button", { name: "Add paperwork" }));

    fireEvent.change(screen.getByLabelText("Type"), { target: { value: "Warranty" } });
    fireEvent.change(screen.getByLabelText("Expires on"), {
      target: { value: "2028-01-15" },
    });
    fireEvent.change(screen.getByLabelText("Provider (optional)"), {
      target: { value: "  Carmax  " },
    });
    fireEvent.change(screen.getByLabelText("Notes (optional)"), {
      target: { value: "   " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save paperwork" }));

    await waitFor(() => {
      expect(createRenewalRecordMock).toHaveBeenCalledWith({
        type: "Warranty",
        provider: "Carmax",
        expiresOn: "2028-01-15",
        // An empty cost field means no cost, never zero.
        cost: null,
        notes: null,
      });
    });

    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.renewals });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.health });
  });

  it("edits a renewal from its row", async () => {
    renderPage();

    await screen.findByRole("table");
    fireEvent.click(
      screen.getByRole("button", {
        name: "Edit Insurance renewal from Example Mutual, expires Dec 31, 2026",
      }),
    );

    expect(screen.getByLabelText("Provider (optional)")).toHaveValue("Example Mutual");
    expect(screen.getByLabelText("Cost (USD, optional)")).toHaveValue("720");

    fireEvent.change(screen.getByLabelText("Provider (optional)"), {
      target: { value: "Progressive" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save paperwork" }));

    await waitFor(() => {
      expect(updateRenewalRecordMock).toHaveBeenCalledWith(
        insurance.id,
        expect.objectContaining({ type: "Insurance", provider: "Progressive" }),
      );
    });
  });

  it("shows the API field error on the field it names", async () => {
    createRenewalRecordMock.mockResolvedValue({
      ok: false,
      status: 400,
      problem: {
        message: "One or more validation errors occurred.",
        fieldErrors: { expiresOn: ["Expiry date must be on or after 1950-01-01."] },
      },
    });

    renderPage();

    await screen.findByRole("table");
    fireEvent.click(screen.getByRole("button", { name: "Add paperwork" }));
    fireEvent.click(screen.getByRole("button", { name: "Save paperwork" }));

    expect(
      await screen.findByText("Expiry date must be on or after 1950-01-01."),
    ).toBeInTheDocument();
  });

  it("asks before deleting and refreshes both lists", async () => {
    const { client } = renderPage();
    const invalidate = vi.spyOn(client, "invalidateQueries");

    await screen.findByRole("table");
    fireEvent.click(
      screen.getByRole("button", {
        name: "Delete Inspection renewal, expires Nov 30, 2026",
      }),
    );

    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete renewal" }));

    await waitFor(() => {
      expect(deleteRenewalRecordMock).toHaveBeenCalledWith(inspection.id);
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.renewals });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.health });
    expect(
      screen.getByText("Deleted the inspection renewal, expiring Nov 30, 2026."),
    ).toBeInTheDocument();
  });

  it("keeps the confirmation open and reports a failed delete", async () => {
    deleteRenewalRecordMock.mockResolvedValue({
      ok: false,
      problem: { message: "The renewal could not be deleted. Try again.", fieldErrors: {} },
    });

    renderPage();

    await screen.findByRole("table");
    fireEvent.click(
      screen.getByRole("button", {
        name: "Delete Inspection renewal, expires Nov 30, 2026",
      }),
    );

    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete renewal" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "The renewal could not be deleted. Try again.",
    );
  });

  it("returns focus to the control that opened the form", async () => {
    renderPage();

    await screen.findByRole("table");
    const add = screen.getByRole("button", { name: "Add paperwork" });
    // Deliberately not focused first: the trigger comes from the click event,
    // so a pointer click that never focused the button still restores it.
    fireEvent.click(add);

    expect(await screen.findByRole("dialog")).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(add).toHaveFocus());
  });

  it("gives two renewals of the same type different button names", async () => {
    loadRenewalsMock.mockResolvedValue([insurance, secondInsurance]);

    renderPage();

    await screen.findByRole("table");

    const edits = screen.getAllByRole("button", { name: /^Edit Insurance renewal/ });

    expect(edits.map((button) => button.getAttribute("aria-label"))).toEqual([
      "Edit Insurance renewal from Example Mutual, expires Dec 31, 2026",
      "Edit Insurance renewal from Second Mutual, expires Jan 31, 2027",
    ]);
    expect(
      screen.getByRole("button", {
        name: "Delete Insurance renewal from Second Mutual, expires Jan 31, 2027",
      }),
    ).toBeInTheDocument();
  });

  it("announces every deletion separately, including a second one", async () => {
    loadRenewalsMock.mockResolvedValue([inspection, insurance]);

    renderPage();

    await screen.findByRole("table");

    fireEvent.click(
      screen.getByRole("button", {
        name: "Delete Inspection renewal, expires Nov 30, 2026",
      }),
    );
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Delete renewal",
      }),
    );

    expect(
      await screen.findByText("Deleted the inspection renewal, expiring Nov 30, 2026."),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Delete Insurance renewal from Example Mutual, expires Dec 31, 2026",
      }),
    );
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Delete renewal",
      }),
    );

    expect(
      await screen.findByText(
        "Deleted the insurance renewal from Example Mutual, expiring Dec 31, 2026.",
      ),
    ).toBeInTheDocument();
  });
});
