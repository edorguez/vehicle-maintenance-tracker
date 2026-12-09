import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Home from "./page";

describe("Home", () => {
  it("names the product and states what it does", () => {
    render(<Home />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Vehicle Maintenance Tracker" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Maintenance history and car health at a glance."),
    ).toBeInTheDocument();
  });
});
