import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { signUp } from "@/features/auth/api";
import RegisterPage from "./page";

const navigation = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => navigation,
}));

vi.mock("@/features/auth/api", () => ({
  signUp: vi.fn(),
}));

const signUpMock = vi.mocked(signUp);

describe("RegisterPage", () => {
  it("shows server field errors next to the matching inputs", async () => {
    signUpMock.mockResolvedValue({
      ok: false,
      status: 400,
      problem: {
        message: "One or more validation errors occurred.",
        fieldErrors: {
          password: ["Passwords must have at least one digit.", "Passwords must have one symbol."],
        },
      },
    });
    render(<RegisterPage />);

    fireEvent.change(screen.getByLabelText("Display name"), {
      target: { value: "Alex Rivera" },
    });
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "alex@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    const messages = await screen.findByText(
      /Passwords must have at least one digit\. Passwords must have one symbol\./,
    );
    expect(messages).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription(
      /Passwords must have at least one digit\. Passwords must have one symbol\./,
    );
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("signs up and opens the signed-in page", async () => {
    signUpMock.mockResolvedValue({
      ok: true,
      user: {
        id: "019b0000-0000-7000-8000-000000000000",
        email: "alex@example.com",
        displayName: "Alex Rivera",
        hasVehicle: false,
        isDemo: false,
      },
    });
    render(<RegisterPage />);

    fireEvent.change(screen.getByLabelText("Display name"), {
      target: { value: "Alex Rivera" },
    });
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "alex@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "Sup3r-secret!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(
      await screen.findByRole("button", { name: "Create account" }),
    ).toBeEnabled();
    expect(signUpMock).toHaveBeenCalledWith({
      displayName: "Alex Rivera",
      email: "alex@example.com",
      password: "Sup3r-secret!",
    });
    expect(navigation.replace).toHaveBeenCalledWith("/");
  });

  it("links back to sign in", () => {
    render(<RegisterPage />);

    expect(screen.getByRole("link", { name: "Sign in instead" })).toHaveAttribute(
      "href",
      "/login",
    );
  });
});
