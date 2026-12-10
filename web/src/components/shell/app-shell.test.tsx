import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { signOut } from "@/features/auth/api";
import { loadVehicle, updateOdometer } from "@/features/vehicle/api";
import { useGarageStore } from "@/features/garage/store";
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

beforeEach(() => {
  vi.clearAllMocks();
  currentPath.value = "/garage";
  loadVehicleMock.mockResolvedValue({ status: "found", vehicle });
  useGarageStore.setState({ selectedKey: null, hoveredKey: null });
});

describe("AppShell", () => {
  it("shows the nav, the current mileage and the log-service action", async () => {
    render(<AppShell>content</AppShell>);

    expect(screen.getByRole("link", { name: "Garage" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(await screen.findByText("52,300 mi")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Log service" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });

  it("updates the odometer from the header", async () => {
    updateOdometerMock.mockResolvedValue({
      ok: true,
      vehicle: { ...vehicle, currentMileage: 54_100 },
    });
    render(<AppShell>content</AppShell>);

    fireEvent.click(await screen.findByRole("button", { name: "Update" }));
    fireEvent.change(screen.getByLabelText("Odometer (mi)"), {
      target: { value: "54100" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("54,100 mi")).toBeInTheDocument();
    expect(updateOdometerMock).toHaveBeenCalledWith(54_100);
    expect(navigation.refresh).toHaveBeenCalled();
  });

  it("keeps the editor open and shows the API message when saving fails", async () => {
    updateOdometerMock.mockResolvedValue({
      ok: false,
      status: 400,
      problem: {
        message: "Mileage must be between 0 and 2000000.",
        fieldErrors: {},
      },
    });
    render(<AppShell>content</AppShell>);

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

  it("clears user state before returning to the login screen", async () => {
    useGarageStore.setState({ selectedKey: "tires", hoveredKey: "brakes" });
    signOutMock.mockResolvedValue(undefined);
    render(<AppShell>content</AppShell>);

    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));

    await waitFor(() => {
      expect(signOutMock).toHaveBeenCalledOnce();
      expect(navigation.replace).toHaveBeenCalledWith("/login");
    });
    expect(useGarageStore.getState().selectedKey).toBeNull();
    expect(useGarageStore.getState().hoveredKey).toBeNull();
  });
});
