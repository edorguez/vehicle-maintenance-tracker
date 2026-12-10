import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryKeys, RECORD_MUTATION_KEYS } from "@/lib/query-keys";
import { createRecord, loadCatalog, updateRecord } from "./api";
import { LogServiceForm } from "./log-service-form";

vi.mock("./api", () => ({
  createRecord: vi.fn(),
  updateRecord: vi.fn(),
  loadCatalog: vi.fn(),
}));

const createRecordMock = vi.mocked(createRecord);
const updateRecordMock = vi.mocked(updateRecord);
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
    key: "brakes",
    name: "Brakes",
    group: "part",
    defaultIntervalMiles: 30_000,
    defaultIntervalMonths: 36,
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

const record = {
  id: "019b0000-0000-7000-8000-000000000002",
  performedOn: "2026-12-08",
  mileage: 52_300,
  title: "Tire rotation",
  category: "Maintenance",
  cost: 119,
  shop: null,
  notes: null,
  componentKeys: ["tires"],
  createdAt: "2026-12-08T17:00:00Z",
  updatedAt: "2026-12-08T17:00:00Z",
};

function renderForm(props: { record?: typeof record } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const onOpenChange = vi.fn();

  render(
    <QueryClientProvider client={client}>
      <LogServiceForm
        open
        onOpenChange={onOpenChange}
        defaultMileage={52_300}
        {...props}
      />
    </QueryClientProvider>,
  );

  return { client, onOpenChange };
}

beforeEach(() => {
  vi.clearAllMocks();
  loadCatalogMock.mockResolvedValue(catalog);
  createRecordMock.mockResolvedValue({
    ok: true,
    record: { ...record, id: "019b0000-0000-7000-8000-000000000003" },
  });
  updateRecordMock.mockResolvedValue({ ok: true, record });
});

describe("LogServiceForm", () => {
  it("asks for every US-4 field and groups the components", async () => {
    renderForm();

    expect(screen.getByLabelText("Date")).toBeInTheDocument();
    expect(screen.getByLabelText("Mileage (mi)")).toHaveValue(52_300);
    expect(screen.getByLabelText("Title")).toBeInTheDocument();
    expect(screen.getByLabelText("Category")).toHaveValue("Maintenance");
    expect(screen.getByLabelText("Cost (USD)")).toBeInTheDocument();
    expect(screen.getByLabelText("Shop (optional)")).toBeInTheDocument();
    expect(screen.getByLabelText("Notes (optional)")).toBeInTheDocument();

    expect(await screen.findByLabelText("Tires and wheels")).toBeInTheDocument();

    // Each visible caption is a programmatically named group, not just text.
    const parts = within(screen.getByRole("group", { name: "Parts" }));
    const fluids = within(screen.getByRole("group", { name: "Fluids" }));
    const other = within(screen.getByRole("group", { name: "Other" }));

    expect(parts.getByLabelText("Tires and wheels")).toBeInTheDocument();
    expect(fluids.getByLabelText("Engine oil")).toBeInTheDocument();
    expect(other.getByLabelText("Seats")).toBeInTheDocument();
  });

  it("blocks a blank title before calling the API", async () => {
    renderForm();

    fireEvent.click(screen.getByRole("button", { name: "Save service" }));

    expect(await screen.findByText("Enter a title.")).toBeInTheDocument();
    expect(createRecordMock).not.toHaveBeenCalled();
  });

  it("blocks mileage that is not a whole number", async () => {
    renderForm();

    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Tires" } });
    fireEvent.change(screen.getByLabelText("Mileage (mi)"), { target: { value: "1.5" } });
    fireEvent.click(screen.getByRole("button", { name: "Save service" }));

    expect(await screen.findByText("Use whole miles.")).toBeInTheDocument();
    expect(createRecordMock).not.toHaveBeenCalled();
  });

  it("saves a new record and invalidates every derived view", async () => {
    const { client, onOpenChange } = renderForm();
    const invalidate = vi.spyOn(client, "invalidateQueries");

    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "  Tire rotation " },
    });
    fireEvent.click(await screen.findByLabelText("Tires and wheels"));
    fireEvent.click(screen.getByLabelText("Engine oil"));
    fireEvent.click(screen.getByRole("button", { name: "Save service" }));

    await waitFor(() => {
      expect(createRecordMock).toHaveBeenCalledWith(
        expect.objectContaining({
          mileage: 52_300,
          title: "Tire rotation",
          category: "Maintenance",
          cost: 0,
          shop: null,
          notes: null,
          componentKeys: ["tires", "engine-oil"],
        }),
      );
    });

    for (const key of RECORD_MUTATION_KEYS) {
      expect(invalidate).toHaveBeenCalledWith({ queryKey: key });
    }
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("saves a record with zero components", async () => {
    renderForm();

    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Inspection" } });
    fireEvent.click(screen.getByRole("button", { name: "Save service" }));

    await waitFor(() => {
      expect(createRecordMock).toHaveBeenCalledWith(
        expect.objectContaining({ componentKeys: [] }),
      );
    });
  });

  it("updates an existing record through the same form", async () => {
    renderForm({ record });

    expect(await screen.findByLabelText("Tires and wheels")).toBeChecked();
    expect(screen.getByLabelText("Brakes")).not.toBeChecked();
    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "Tire rotation and balance" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save service" }));

    await waitFor(() => {
      expect(updateRecordMock).toHaveBeenCalledWith(
        record.id,
        expect.objectContaining({
          title: "Tire rotation and balance",
          componentKeys: ["tires"],
        }),
      );
    });
    expect(createRecordMock).not.toHaveBeenCalled();
  });

  it("shows the API field errors and keeps the dialog open", async () => {
    createRecordMock.mockResolvedValue({
      ok: false,
      status: 400,
      problem: {
        message: "One or more validation errors occurred.",
        fieldErrors: { title: ["Title must be at most 120 characters."] },
      },
    });
    const { onOpenChange } = renderForm();

    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Tires" } });
    fireEvent.click(screen.getByRole("button", { name: "Save service" }));

    expect(
      await screen.findByText("Title must be at most 120 characters."),
    ).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("still allows saving when the component catalog fails", async () => {
    loadCatalogMock.mockRejectedValue(new Error("offline"));
    renderForm();

    expect(
      await screen.findByText(
        "Components could not be loaded. You can still save without them.",
      ),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Tires" } });
    fireEvent.click(screen.getByRole("button", { name: "Save service" }));

    await waitFor(() => {
      expect(createRecordMock).toHaveBeenCalled();
    });
  });

  it("invalidates the catalog-independent record keys on edit", async () => {
    const { client } = renderForm({ record });
    const invalidate = vi.spyOn(client, "invalidateQueries");

    fireEvent.click(screen.getByRole("button", { name: "Save service" }));

    await waitFor(() => {
      expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.records });
    });
  });
});
