import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createVehicle } from "@/features/vehicle/api";
import OnboardingPage from "./page";

const navigation = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => navigation,
}));

vi.mock("@/features/vehicle/api", () => ({
  createVehicle: vi.fn(),
}));

const createVehicleMock = vi.mocked(createVehicle);

const vehicle = {
  id: "019b0000-0000-7000-8000-000000000001",
  make: "Toyota",
  model: "Corolla",
  year: 2019,
  currentMileage: 52_300,
  nickname: null,
  plate: null,
  vin: null,
  notes: null,
  createdAt: "2026-12-10T00:00:00Z",
  updatedAt: "2026-12-10T00:00:00Z",
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("OnboardingPage", () => {
  it("asks for the car details and offers the optional fields", () => {
    render(<OnboardingPage />);

    expect(screen.getByLabelText("Make")).toBeInTheDocument();
    expect(screen.getByLabelText("Model")).toBeInTheDocument();
    expect(screen.getByLabelText("Year")).toBeInTheDocument();
    expect(screen.getByLabelText("Current mileage (mi)")).toBeInTheDocument();
    expect(screen.getByLabelText("Nickname (optional)")).toBeInTheDocument();
    expect(screen.getByLabelText("Plate (optional)")).toBeInTheDocument();
    expect(screen.getByLabelText("VIN (optional)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add my car" })).toBeInTheDocument();
  });

  it("creates the car with numbers and blank optionals as null", async () => {
    createVehicleMock.mockResolvedValue({ ok: true, vehicle });
    render(<OnboardingPage />);

    fireEvent.change(screen.getByLabelText("Make"), { target: { value: " Toyota " } });
    fireEvent.change(screen.getByLabelText("Model"), { target: { value: "Corolla" } });
    fireEvent.change(screen.getByLabelText("Year"), { target: { value: "2019" } });
    fireEvent.change(screen.getByLabelText("Current mileage (mi)"), {
      target: { value: "52300" },
    });
    fireEvent.change(screen.getByLabelText("Nickname (optional)"), {
      target: { value: "   " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add my car" }));

    await waitFor(() => {
      expect(createVehicleMock).toHaveBeenCalledWith({
        make: " Toyota ",
        model: "Corolla",
        year: 2019,
        currentMileage: 52_300,
        nickname: null,
        plate: null,
        vin: null,
      });
      expect(navigation.replace).toHaveBeenCalledWith("/garage");
    });
  });

  it("shows the field errors the API returns", async () => {
    createVehicleMock.mockResolvedValue({
      ok: false,
      status: 400,
      problem: {
        message: "One or more validation errors occurred.",
        fieldErrors: { vin: ["VIN must be 17 characters and cannot contain I, O or Q."] },
      },
    });
    render(<OnboardingPage />);

    fireEvent.change(screen.getByLabelText("Make"), { target: { value: "Toyota" } });
    fireEvent.change(screen.getByLabelText("Model"), { target: { value: "Corolla" } });
    fireEvent.change(screen.getByLabelText("Year"), { target: { value: "2019" } });
    fireEvent.change(screen.getByLabelText("Current mileage (mi)"), {
      target: { value: "52300" },
    });
    fireEvent.change(screen.getByLabelText("VIN (optional)"), {
      target: { value: "BAD" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add my car" }));

    expect(
      await screen.findByText("VIN must be 17 characters and cannot contain I, O or Q."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("VIN (optional)")).toHaveAttribute("aria-invalid", "true");
    expect(navigation.replace).not.toHaveBeenCalled();
  });
});
