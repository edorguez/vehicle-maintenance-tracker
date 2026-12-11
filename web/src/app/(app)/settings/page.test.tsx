import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadHealth } from "@/features/garage/health-api";
import { loadCatalog } from "@/features/history/api";
import { saveInterval, resetInterval } from "@/features/settings/api";
import { loadVehicle, updateOdometer, updateVehicle } from "@/features/vehicle/api";
import type {
  ComponentHealthResponse,
  HealthResponse,
  VehicleResponse,
} from "@/lib/api-client";
import SettingsPage from "./page";

vi.mock("@/features/garage/health-api", () => ({
  loadHealth: vi.fn(),
}));

vi.mock("@/features/history/api", () => ({
  loadCatalog: vi.fn(),
}));

vi.mock("@/features/settings/api", () => ({
  saveInterval: vi.fn(),
  resetInterval: vi.fn(),
}));

vi.mock("@/features/vehicle/api", () => ({
  loadVehicle: vi.fn(),
  updateVehicle: vi.fn(),
  updateOdometer: vi.fn(),
}));

const loadHealthMock = vi.mocked(loadHealth);
const loadCatalogMock = vi.mocked(loadCatalog);
const saveIntervalMock = vi.mocked(saveInterval);
const resetIntervalMock = vi.mocked(resetInterval);
const loadVehicleMock = vi.mocked(loadVehicle);
const updateVehicleMock = vi.mocked(updateVehicle);
const updateOdometerMock = vi.mocked(updateOdometer);

const vehicle: VehicleResponse = {
  id: "019b0000-0000-7000-8000-000000000001",
  make: "Toyota",
  model: "Corolla",
  year: 2019,
  currentMileage: 52_300,
  nickname: "Daily",
  plate: null,
  vin: null,
  notes: "Commute car",
  createdAt: "2026-12-10T00:00:00Z",
  updatedAt: "2026-12-10T00:00:00Z",
};

function component(
  key: string,
  name: string,
  group: string,
  overrides: Partial<ComponentHealthResponse> = {},
): ComponentHealthResponse {
  return {
    key,
    name,
    group,
    status: "Good",
    lifeRemaining: 0.9,
    lastServicedOn: "2026-11-10",
    lastServicedMileage: 50_000,
    dueOn: null,
    dueAtMileage: 56_000,
    intervalMiles: group === "untracked" ? null : 6_000,
    intervalMonths: group === "untracked" ? null : 6,
    isCustomInterval: false,
    totalSpent: 0,
    openIssue: null,
    ...overrides,
  };
}

const health: HealthResponse = {
  currentMileage: 52_300,
  summary: { good: 1, dueSoon: 0, overdue: 0, needsRepair: 0, noData: 0 },
  components: [
    component("tires", "Tires and wheels", "part"),
    component("battery", "Battery", "part", { intervalMiles: null, intervalMonths: 48 }),
    component("seats", "Seats", "untracked", {
      status: null,
      lifeRemaining: null,
      lastServicedOn: null,
      lastServicedMileage: null,
      dueAtMileage: null,
    }),
  ],
  attention: [],
};

/** Tires once the custom interval has run out. */
const overriddenTires = component("tires", "Tires and wheels", "part", {
  status: "Overdue",
  lifeRemaining: 0,
  dueAtMileage: 51_000,
  intervalMiles: 1_000,
  intervalMonths: null,
  isCustomInterval: true,
});

const overriddenHealth: HealthResponse = {
  ...health,
  components: health.components.map((item) =>
    item.key === "tires" ? overriddenTires : item,
  ),
};

const catalog = [
  {
    key: "tires",
    name: "Tires and wheels",
    group: "part",
    defaultIntervalMiles: 6_000,
    defaultIntervalMonths: 6,
  },
  {
    key: "battery",
    name: "Battery",
    group: "part",
    defaultIntervalMiles: null,
    defaultIntervalMonths: 48,
  },
];

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

  render(
    <QueryClientProvider client={client}>
      <SettingsPage />
    </QueryClientProvider>,
  );

  return { client };
}

beforeEach(() => {
  vi.clearAllMocks();
  loadVehicleMock.mockResolvedValue({ status: "found", vehicle });
  loadHealthMock.mockResolvedValue(health);
  loadCatalogMock.mockResolvedValue(catalog);
  saveIntervalMock.mockResolvedValue({
    ok: true,
    component: overriddenTires,
  });
  resetIntervalMock.mockResolvedValue({ ok: true });
  updateVehicleMock.mockResolvedValue({ ok: true, vehicle });
  updateOdometerMock.mockResolvedValue({ ok: true, vehicle });
});

describe("SettingsPage", () => {
  it("shows the car details, their notes and the owner's-manual caveat", async () => {
    renderPage();

    expect(await screen.findByLabelText("Make")).toHaveValue("Toyota");
    expect(screen.getByLabelText("Model")).toHaveValue("Corolla");
    expect(screen.getByLabelText("Vehicle notes (optional)")).toHaveValue("Commute car");

    const intervals = screen.getByRole("region", { name: "Service intervals" });

    expect(within(intervals).getByText(/Check your owner's manual/)).toBeInTheDocument();
  });

  it("renders one anchored interval control per tracked component", async () => {
    renderPage();

    await screen.findByLabelText("Make");

    // The drawer links to /settings#interval-<key>, so the anchor must exist.
    const tires = document.getElementById("interval-tires");
    expect(tires).not.toBeNull();
    expect(document.getElementById("interval-battery")).not.toBeNull();

    // Untracked components have no interval to tune.
    expect(document.getElementById("interval-seats")).toBeNull();

    const intervals = screen.getByRole("region", { name: "Service intervals" });
    expect(within(intervals).queryByText("Seats")).not.toBeInTheDocument();
    expect(
      within(intervals).getByText("Catalog default: 6,000 mi / 6 months."),
    ).toBeInTheDocument();
  });

  it("changes the status in place after an override is saved", async () => {
    loadHealthMock.mockResolvedValueOnce(health).mockResolvedValueOnce(overriddenHealth);

    renderPage();

    await screen.findByLabelText("Make");

    const row = document.getElementById("interval-tires");
    expect(row).not.toBeNull();
    const tiresRow = within(row as HTMLElement);

    fireEvent.change(tiresRow.getByLabelText("Miles"), { target: { value: "1000" } });
    fireEvent.click(tiresRow.getByRole("button", { name: "Save interval" }));

    await waitFor(() => {
      expect(saveIntervalMock).toHaveBeenCalledWith("tires", 1_000, null);
    });

    // No reload: the PUT reply repaints the row, and the shared health query
    // is read again so /garage agrees. The row is keyed by its stored interval,
    // so the saved values also land in the inputs.
    const updated = within(document.getElementById("interval-tires") as HTMLElement);

    expect(await updated.findByText("Overdue")).toBeInTheDocument();
    expect(updated.getByLabelText("Miles")).toHaveValue(1_000);
    // The saved row remounts, so the confirmation lives in the section's live
    // region and is announced instead of disappearing with the row.
    expect(
      screen.getByText("Tires and wheels interval saved: 1,000 mi."),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(loadHealthMock).toHaveBeenCalledTimes(2);
    });
  });

  it("restores both catalog defaults with reset", async () => {
    loadHealthMock.mockResolvedValueOnce(overriddenHealth).mockResolvedValueOnce(health);

    renderPage();

    await screen.findByLabelText("Make");

    const row = document.getElementById("interval-tires") as HTMLElement;
    const tiresRow = within(row);

    expect(tiresRow.getByText("Overdue")).toBeInTheDocument();
    expect(tiresRow.getByText("Custom interval in use.")).toBeInTheDocument();

    fireEvent.click(tiresRow.getByRole("button", { name: "Reset to default" }));

    await waitFor(() => {
      expect(resetIntervalMock).toHaveBeenCalledWith("tires");
    });
    await waitFor(() => {
      expect(loadHealthMock).toHaveBeenCalledTimes(2);
    });

    const reset = within(document.getElementById("interval-tires") as HTMLElement);

    expect(await reset.findByText("Good")).toBeInTheDocument();
    expect(reset.getByText("Catalog default: 6,000 mi / 6 months.")).toBeInTheDocument();
    expect(
      screen.getByText("Tires and wheels interval reset to the catalog default."),
    ).toBeInTheDocument();
  });

  it("shows the API's odometer floor message when a correction is too low", async () => {
    updateOdometerMock.mockResolvedValue({
      ok: false,
      status: 400,
      problem: {
        message: "One or more validation errors occurred.",
        fieldErrors: {
          mileage: ["Mileage cannot be lower than the highest service record mileage (46,200)."],
        },
      },
    });

    renderPage();

    const odometer = await screen.findByLabelText("Odometer (mi)");
    fireEvent.change(odometer, { target: { value: "45000" } });
    fireEvent.click(screen.getByRole("button", { name: "Save odometer" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Mileage cannot be lower than the highest service record mileage (46,200).",
    );
    expect(updateOdometerMock).toHaveBeenCalledWith(45_000);
  });

  it("refuses to save an empty odometer instead of sending zero", async () => {
    renderPage();

    const odometer = await screen.findByLabelText("Odometer (mi)");
    fireEvent.change(odometer, { target: { value: "" } });

    const save = screen.getByRole("button", { name: "Save odometer" });
    expect(save).toBeDisabled();

    // Pressing Enter in the empty field must not fall through to Number("") = 0.
    fireEvent.submit(odometer.closest("form") as HTMLFormElement);

    expect(updateOdometerMock).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter the odometer reading in whole miles.",
    );
  });

  it("explains why Save is disabled when the odometer has a decimal", async () => {
    renderPage();

    const odometer = await screen.findByLabelText("Odometer (mi)");
    fireEvent.change(odometer, { target: { value: "52300.5" } });

    expect(screen.getByRole("button", { name: "Save odometer" })).toBeDisabled();
    expect(odometer).toHaveAccessibleDescription(
      "Whole miles only. Remove the decimal to save.",
    );
    expect(
      screen.getByText("Whole miles only. Remove the decimal to save."),
    ).toHaveAttribute("role", "status");
  });

  it("keeps both sections headed while the car is still loading", async () => {
    loadVehicleMock.mockReturnValue(new Promise(() => {}));

    renderPage();

    expect(await screen.findByText("Loading odometer…")).toBeInTheDocument();
    expect(screen.queryByText("Odometer unavailable.")).not.toBeInTheDocument();

    // The region labels must resolve in the pending branch too.
    expect(screen.getByRole("region", { name: "Odometer" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Car details" })).toBeInTheDocument();
    expect(screen.getByText("Loading car details…")).toBeInTheDocument();
  });

  it("saves the car details and its notes", async () => {
    renderPage();

    fireEvent.change(await screen.findByLabelText("Nickname (optional)"), {
      target: { value: "Weekend" },
    });
    fireEvent.change(screen.getByLabelText("Vehicle notes (optional)"), {
      target: { value: "Tires: CrossClimate 2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save details" }));

    await waitFor(() => {
      expect(updateVehicleMock).toHaveBeenCalledWith(
        expect.objectContaining({
          make: "Toyota",
          nickname: "Weekend",
          notes: "Tires: CrossClimate 2",
        }),
      );
    });
    expect(await screen.findByText("Car details saved.")).toBeInTheDocument();
  });

  it("shows the interval error state with a retry", async () => {
    loadHealthMock.mockRejectedValueOnce(new Error("The API is unavailable."));

    renderPage();

    const intervals = screen.getByRole("region", { name: "Service intervals" });

    expect(await within(intervals).findByRole("alert")).toHaveTextContent(
      "The API is unavailable.",
    );

    fireEvent.click(within(intervals).getByRole("button", { name: "Try again" }));

    expect(
      await within(intervals).findByRole("heading", { name: "Tires and wheels" }),
    ).toBeInTheDocument();
  });
});
