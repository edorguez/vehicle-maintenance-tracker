import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadSession } from "@/features/auth/api";
import AuthenticatedLayout from "./layout";

const navigation = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
const currentPath = vi.hoisted(() => ({ value: "/garage" }));

vi.mock("next/navigation", () => ({
  useRouter: () => navigation,
  usePathname: () => currentPath.value,
}));

vi.mock("@/features/auth/api", () => ({
  loadSession: vi.fn(),
}));

vi.mock("@/components/shell/app-shell", () => ({
  AppShell: ({ children }: { children: ReactNode }) => (
    <div data-testid="shell">{children}</div>
  ),
}));

const loadSessionMock = vi.mocked(loadSession);

const user = {
  id: "019b0000-0000-7000-8000-000000000000",
  email: "alex@example.com",
  displayName: "Alex Rivera",
  hasVehicle: true,
  isDemo: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  currentPath.value = "/garage";
});

describe("AuthenticatedLayout", () => {
  it("sends a signed-out visitor to /login", async () => {
    loadSessionMock.mockResolvedValue({ status: "signed-out" });

    render(<AuthenticatedLayout>content</AuthenticatedLayout>);

    await waitFor(() => {
      expect(navigation.replace).toHaveBeenCalledWith("/login");
    });
  });

  it("sends an account without a car to /onboarding", async () => {
    loadSessionMock.mockResolvedValue({
      status: "signed-in",
      user: { ...user, hasVehicle: false },
    });

    render(<AuthenticatedLayout>content</AuthenticatedLayout>);

    await waitFor(() => {
      expect(navigation.replace).toHaveBeenCalledWith("/onboarding");
    });
  });

  it("shows onboarding bare, without the app shell", async () => {
    currentPath.value = "/onboarding";
    loadSessionMock.mockResolvedValue({
      status: "signed-in",
      user: { ...user, hasVehicle: false },
    });

    render(<AuthenticatedLayout>onboarding</AuthenticatedLayout>);

    expect(await screen.findByText("onboarding")).toBeInTheDocument();
    expect(screen.queryByTestId("shell")).not.toBeInTheDocument();
  });

  it("sends a car owner away from onboarding", async () => {
    currentPath.value = "/onboarding";
    loadSessionMock.mockResolvedValue({ status: "signed-in", user });

    render(<AuthenticatedLayout>content</AuthenticatedLayout>);

    await waitFor(() => {
      expect(navigation.replace).toHaveBeenCalledWith("/garage");
    });
  });

  it("wraps signed-in vehicle routes in the shell", async () => {
    loadSessionMock.mockResolvedValue({ status: "signed-in", user });

    render(<AuthenticatedLayout>garage</AuthenticatedLayout>);

    expect(await screen.findByText("garage")).toBeInTheDocument();
    expect(screen.getByTestId("shell")).toBeInTheDocument();
  });

  it("offers a retry instead of signing the user out when the API is unavailable", async () => {
    loadSessionMock
      .mockResolvedValueOnce({ status: "unavailable" })
      .mockResolvedValueOnce({ status: "signed-in", user });

    render(<AuthenticatedLayout>garage</AuthenticatedLayout>);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Can't check your session right now.",
    );
    expect(navigation.replace).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("garage")).toBeInTheDocument();
    expect(loadSessionMock).toHaveBeenCalledTimes(2);
  });
});
