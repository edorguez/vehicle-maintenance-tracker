import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { signOut } from "@/features/auth/api";
import { loadVehicle, updateOdometer } from "@/features/vehicle/api";
import { useGarageStore } from "@/features/garage/store";
import { queryKeys } from "@/lib/query-keys";
import { AppShell } from "./app-shell";

const navigation = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
const currentPath = vi.hoisted(() => ({ value: "/garage" }));

vi.mock("next/navigation", () => ({
  useRouter: () => navigation,
  usePathname: () => currentPath.value,
}));

vi.mock("@/features/auth/api", () => ({
  signOut: vi.fn(),
}));

vi.mock("@/features/vehicle/api", () => ({
  loadVehicle: vi.fn(),
  updateOdometer: vi.fn(),
}));

vi.mock("@/features/history/log-service-form", () => ({
  LogServiceForm: ({ open }: { open: boolean }) =>
    open ? <div data-testid="log-service-form" /> : null,
}));

const loadVehicleMock = vi.mocked(loadVehicle);
const updateOdometerMock = vi.mocked(updateOdometer);
const signOutMock = vi.mocked(signOut);

const vehicle = {
  id: "019b0000-0000-7000-8000-000000000001",
  make: "Toyota",
  model: "Corolla",
  year: 2019,
  currentMileage: 52_300,
  nickname: "Daily",
  plate: null,
  vin: null,
  notes: null,
  createdAt: "2026-12-10T00:00:00Z",
  updatedAt: "2026-12-10T00:00:00Z",
};

function renderShell() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  render(
    <QueryClientProvider client={client}>
      <AppShell>content</AppShell>
    </QueryClientProvider>,
  );

  return { client };
}

beforeEach(() => {
  vi.clearAllMocks();
  currentPath.value = "/garage";
  loadVehicleMock.mockResolvedValue({ status: "found", vehicle });
  useGarageStore.setState({ selectedKey: null, hoveredKey: null });
});

describe("AppShell", () => {
  it("shows the nav, the current mileage and the log-service action", async () => {
    renderShell();

    expect(screen.getByRole("link", { name: "Garage" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(await screen.findByText("52,300 mi")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Log service" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });

  it("opens the log-service form from the header", async () => {
    renderShell();

    expect(screen.queryByTestId("log-service-form")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Log service" }));

    expect(await screen.findByTestId("log-service-form")).toBeInTheDocument();
  });

  it("updates the odometer and invalidates health", async () => {
    const { client } = renderShell();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    updateOdometerMock.mockResolvedValue({
      ok: true,
      vehicle: { ...vehicle, currentMileage: 54_100 },
    });

    fireEvent.click(await screen.findByRole("button", { name: "Update" }));
    fireEvent.change(screen.getByLabelText("Odometer (mi)"), {
      target: { value: "54100" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("54,100 mi")).toBeInTheDocument();
    expect(updateOdometerMock).toHaveBeenCalledWith(54_100);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.health });
  });

  it("keeps the editor open and shows the API message when saving fails", async () => {
    renderShell();
    updateOdometerMock.mockResolvedValue({
      ok: false,
      status: 400,
      problem: {
        message: "Mileage must be between 0 and 2000000.",
        fieldErrors: {},
      },
    });

    fireEvent.click(await screen.findByRole("button", { name: "Update" }));
    fireEvent.change(screen.getByLabelText("Odometer (mi)"), {
      target: { value: "-5" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Mileage must be between 0 and 2000000.",
    );
    expect(screen.getByLabelText("Odometer (mi)")).toBeInTheDocument();
  });

  it("will not send an empty odometer reading", async () => {
    renderShell();

    fireEvent.click(await screen.findByRole("button", { name: "Update" }));
    const input = screen.getByLabelText("Odometer (mi)");
    fireEvent.change(input, { target: { value: "" } });

    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();

    // Number("") is 0, so an unguarded submit would zero the reading.
    fireEvent.submit(input.closest("form") as HTMLFormElement);

    expect(updateOdometerMock).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter the odometer reading in whole miles.",
    );
  });

  it("shows the record floor message instead of the generic validation summary", async () => {
    renderShell();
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

    fireEvent.click(await screen.findByRole("button", { name: "Update" }));
    fireEvent.change(screen.getByLabelText("Odometer (mi)"), {
      target: { value: "45000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Mileage cannot be lower than the highest service record mileage (46,200).",
    );
    expect(updateOdometerMock).toHaveBeenCalledWith(45_000);
  });

  it("clears every user-scoped cache before returning to the login screen", async () => {
    const { client } = renderShell();
    client.setQueryData(queryKeys.records, { items: [] });
    client.setQueryData(queryKeys.vehicle, { status: "found", vehicle });
    useGarageStore.setState({ selectedKey: "tires", hoveredKey: "brakes" });
    signOutMock.mockResolvedValue(true);

    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));

    await waitFor(() => {
      expect(signOutMock).toHaveBeenCalledOnce();
      expect(navigation.replace).toHaveBeenCalledWith("/login");
    });
    // The records query is not mounted, so it proves the cache was cleared.
    expect(client.getQueryData(queryKeys.records)).toBeUndefined();
    expect(useGarageStore.getState().selectedKey).toBeNull();
    expect(useGarageStore.getState().hoveredKey).toBeNull();
  });

  it("keeps the session and reports an error when sign-out fails", async () => {
    const { client } = renderShell();
    client.setQueryData(queryKeys.records, { items: [] });
    useGarageStore.setState({ selectedKey: "tires", hoveredKey: null });
    signOutMock.mockResolvedValue(false);

    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not sign out.");
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(client.getQueryData(queryKeys.records)).toEqual({ items: [] });
    expect(useGarageStore.getState().selectedKey).toBe("tires");
  });
});
