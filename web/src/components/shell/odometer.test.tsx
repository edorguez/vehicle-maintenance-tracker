import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { VehicleResult } from "@/features/vehicle/api";
import { Odometer } from "./odometer";

const vehicleResult: VehicleResult = {
  ok: true,
  vehicle: {
    id: "019b0000-0000-7000-8000-000000000001",
    make: "Toyota",
    model: "Corolla",
    year: 2019,
    currentMileage: 52_400,
    nickname: "Daily",
    plate: null,
    vin: null,
    notes: null,
    createdAt: "2026-12-10T00:00:00Z",
    updatedAt: "2026-12-10T00:00:00Z",
  },
};

function renderOdometer(onSave = vi.fn().mockResolvedValue(vehicleResult)) {
  render(<Odometer mileage={52_300} onSave={onSave} />);
  fireEvent.click(screen.getByRole("button", { name: "Update" }));

  return { onSave };
}

describe("Odometer", () => {
  it("explains why Save is disabled when the reading is not a whole number", () => {
    renderOdometer();
    const input = screen.getByLabelText("Odometer (mi)");

    fireEvent.change(input, { target: { value: "52300.5" } });

    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(input).toHaveAccessibleDescription(
      "Whole miles only. Remove the decimal to save.",
    );
    expect(
      screen.getByText("Whole miles only. Remove the decimal to save."),
    ).toBeVisible();
    // The hint is live: it appears while the user is still in the field.
    expect(screen.getByRole("status")).toHaveTextContent(
      "Whole miles only. Remove the decimal to save.",
    );
  });

  it("explains why Save is disabled when the reading is empty", () => {
    renderOdometer();
    const input = screen.getByLabelText("Odometer (mi)");

    fireEvent.change(input, { target: { value: "" } });

    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(input).toHaveAccessibleDescription("Enter a reading to save.");
  });

  it("saves a whole number and closes the editor", async () => {
    const { onSave } = renderOdometer();
    const input = screen.getByLabelText("Odometer (mi)");

    fireEvent.change(input, { target: { value: "52400" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onSave).toHaveBeenCalledWith(52_400));
    expect(screen.queryByLabelText("Odometer (mi)")).not.toBeInTheDocument();
    // The parent owns the reading, so this component re-renders from its prop.
    expect(screen.getByText(/52,300 mi/)).toBeInTheDocument();
  });
});
