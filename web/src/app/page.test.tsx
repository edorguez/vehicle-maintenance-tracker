import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { loadCurrentUser, signOut } from "@/features/auth/api";
import Home from "./page";

const navigation = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => navigation,
}));

vi.mock("@/features/auth/api", () => ({
  loadCurrentUser: vi.fn(),
  signOut: vi.fn(),
}));

const loadMock = vi.mocked(loadCurrentUser);
const signOutMock = vi.mocked(signOut);

describe("Home", () => {
  it("shows the signed-in account", async () => {
    loadMock.mockResolvedValue({
      kind: "signedIn",
      user: {
        id: "019b0000-0000-7000-8000-000000000000",
        email: "alex@example.com",
        displayName: "Alex Rivera",
        hasVehicle: false,
        isDemo: false,
      },
    });

    render(<Home />);

    expect(
      await screen.findByText("Signed in as Alex Rivera"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Vehicle Maintenance Tracker" }),
    ).toBeInTheDocument();
  });

  it("sends a signed-out visitor to /login", async () => {
    loadMock.mockResolvedValue({ kind: "signedOut" });

    render(<Home />);

    await waitFor(() => {
      expect(navigation.replace).toHaveBeenCalledWith("/login");
    });
  });

  it("shows a retry instead of signing out when the session check fails", async () => {
    loadMock.mockResolvedValueOnce({
      kind: "error",
      message: "Could not check your session.",
    });

    render(<Home />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not check your session.",
    );
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("recovers when the retry succeeds", async () => {
    loadMock
      .mockResolvedValueOnce({ kind: "error", message: "Could not check your session." })
      .mockResolvedValueOnce({
        kind: "signedIn",
        user: {
          id: "019b0000-0000-7000-8000-000000000000",
          email: "alex@example.com",
          displayName: "Alex Rivera",
          hasVehicle: false,
          isDemo: false,
        },
      });

    render(<Home />);

    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Signed in as Alex Rivera")).toBeInTheDocument();
  });

  it("clears the session and returns to /login", async () => {
    loadMock.mockResolvedValue({
      kind: "signedIn",
      user: {
        id: "019b0000-0000-7000-8000-000000000000",
        email: "alex@example.com",
        displayName: "Alex Rivera",
        hasVehicle: false,
        isDemo: false,
      },
    });
    signOutMock.mockResolvedValue(undefined);

    render(<Home />);

    fireEvent.click(await screen.findByRole("button", { name: "Sign out" }));

    await waitFor(() => {
      expect(signOutMock).toHaveBeenCalledOnce();
      expect(navigation.replace).toHaveBeenCalledWith("/login");
    });
  });
});
