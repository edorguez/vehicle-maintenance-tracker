import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { signIn, signInAsDemo } from "@/features/auth/api";
import LoginPage from "./page";

const navigation = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => navigation,
}));

vi.mock("@/features/auth/api", () => ({
  signIn: vi.fn(),
  signInAsDemo: vi.fn(),
}));

const signInMock = vi.mocked(signIn);
const demoMock = vi.mocked(signInAsDemo);

describe("LoginPage", () => {
  it("offers email/password, a register link and Explore demo as the primary action", () => {
    render(<LoginPage />);

    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute(
      "href",
      "/register",
    );
    expect(screen.getByRole("button", { name: "Explore demo" })).toBeInTheDocument();
  });

  it("shows the generic API message when credentials are rejected", async () => {
    signInMock.mockResolvedValue({
      ok: false,
      status: 401,
      problem: { message: "Invalid email or password.", fieldErrors: {} },
    });
    render(<LoginPage />);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "alex@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "wrong-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid email or password.",
    );
    expect(signInMock).toHaveBeenCalledWith("alex@example.com", "wrong-password");
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("shows the field errors the API returns for invalid input", async () => {
    signInMock.mockResolvedValue({
      ok: false,
      status: 400,
      problem: {
        message: "One or more validation errors occurred.",
        fieldErrors: { email: ["Enter a valid email address."] },
      },
    });
    render(<LoginPage />);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "not-an-email" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Enter a valid email address.")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription(
      "Enter a valid email address.",
    );
  });

  it("signs in as the demo user and opens the signed-in page", async () => {
    demoMock.mockResolvedValue({
      ok: true,
      user: {
        id: "019b0000-0000-7000-8000-000000000000",
        email: "demo@example.com",
        displayName: "Demo Driver",
        hasVehicle: true,
        isDemo: true,
      },
    });
    render(<LoginPage />);

    fireEvent.click(screen.getByRole("button", { name: "Explore demo" }));

    expect(await screen.findByRole("button", { name: "Explore demo" })).toBeEnabled();
    expect(demoMock).toHaveBeenCalledOnce();
    expect(navigation.replace).toHaveBeenCalledWith("/");
    expect(navigation.refresh).toHaveBeenCalled();
  });
});
