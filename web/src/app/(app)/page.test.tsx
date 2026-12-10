import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Home from "./page";

const navigation = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => navigation,
}));

describe("Home", () => {
  it("opens the garage for a signed-in account with a car", () => {
    render(<Home />);

    expect(navigation.replace).toHaveBeenCalledWith("/garage");
  });
});
