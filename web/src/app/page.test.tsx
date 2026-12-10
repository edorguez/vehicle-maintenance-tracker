import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { loadSession, signOut } from "@/features/auth/api";
import Home from "./page";

const navigation = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => navigation,
}));

vi.mock("@/features/auth/api", () => ({
  loadSession: vi.fn(),
  signOut: vi.fn(),
}));

const loadMock = vi.mocked(loadSession);
const signOutMock = vi.mocked(signOut);

const user = {
  id: "019b0000-0000-7000-8000-000000000000",
  email: "alex@example.com",
  displayName: "Alex Rivera",
  hasVehicle: false,
  isDemo: false,
};

describe("Home", () => {
  it("shows the signed-in account", async () => {
    loadMock.mockResolvedValue({ status: "signed-in", user });

    render(<Home />);

    expect(
      await screen.findByText("Signed in as Alex Rivera"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Vehicle Maintenance Tracker" }),
    ).toBeInTheDocument();
  });

  it("sends a signed-out visitor to /login", async () => {
    loadMock.mockResolvedValue({ status: "signed-out" });

    render(<Home />);

    await waitFor(() => {
      expect(navigation.replace).toHaveBeenCalledWith("/login");
    });
  });

  it("keeps the page and offers a retry when the API is unavailable", async () => {
    loadMock.mockResolvedValue({ status: "unavailable" });

    render(<Home />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Can't check your session right now.",
    );
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("clears the session and returns to /login", async () => {
    loadMock.mockResolvedValue({ status: "signed-in", user });
    signOutMock.mockResolvedValue(undefined);

    render(<Home />);

    fireEvent.click(await screen.findByRole("button", { name: "Sign out" }));

    await waitFor(() => {
      expect(signOutMock).toHaveBeenCalledOnce();
      expect(navigation.replace).toHaveBeenCalledWith("/login");
    });
  });
});
