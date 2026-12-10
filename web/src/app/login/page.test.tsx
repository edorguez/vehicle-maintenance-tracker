import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

type StubAnimation = { cancel: ReturnType<typeof vi.fn>; finished: Promise<void> };

const nativeAnimate = Element.prototype.animate;
const nativeMatchMedia = window.matchMedia;

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  if (nativeAnimate) {
    Element.prototype.animate = nativeAnimate;
  } else {
    Reflect.deleteProperty(Element.prototype, "animate");
  }

  if (nativeMatchMedia) {
    window.matchMedia = nativeMatchMedia;
  } else {
    Reflect.deleteProperty(window, "matchMedia");
  }
});

/** Records every animation the page starts; `finished` decides when it ends. */
function stubAnimations(finished: () => Promise<void> = () => Promise.resolve()) {
  const created: StubAnimation[] = [];
  const animate = vi.fn<
    (keyframes: Keyframe[], options: KeyframeAnimationOptions) => StubAnimation
  >(() => {
    const animation: StubAnimation = { cancel: vi.fn(), finished: finished() };
    created.push(animation);
    return animation;
  });

  Element.prototype.animate = animate as unknown as Element["animate"];

  return { animate, created };
}

function stubReducedMotion(matches: boolean) {
  window.matchMedia = vi.fn((query: string) => ({
    matches,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

describe("LoginPage", () => {
  it("offers email/password, a register link and Explore demo as the primary action", () => {
    const { container } = render(<LoginPage />);

    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute(
      "href",
      "/register",
    );
    expect(screen.getByRole("button", { name: "Explore demo" })).toBeInTheDocument();
    // DESIGN.md: the car outline illustrates the bay; it carries no information.
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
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

  it("keeps the form usable while the entrance animation is still running", () => {
    // The entrance tween never finishes during this test.
    const { animate } = stubAnimations(() => new Promise<void>(() => {}));
    render(<LoginPage />);

    expect(animate).toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "alex@example.com" },
    });

    expect(screen.getByLabelText("Email")).toHaveValue("alex@example.com");
    expect(screen.getByLabelText("Email")).toBeEnabled();
    expect(screen.getByLabelText("Password")).toBeEnabled();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Explore demo" })).toBeEnabled();
  });

  it("plays no entrance motion when the user prefers reduced motion", () => {
    stubReducedMotion(true);
    const { animate } = stubAnimations();
    render(<LoginPage />);

    expect(animate).not.toHaveBeenCalled();
  });

  it("cancels every entrance animation when the route unmounts the page", () => {
    const { animate, created } = stubAnimations(() => new Promise<void>(() => {}));
    const { unmount } = render(<LoginPage />);

    expect(animate).toHaveBeenCalled();
    expect(created.length).toBeGreaterThan(0);

    unmount();

    for (const animation of created) {
      expect(animation.cancel).toHaveBeenCalledOnce();
    }
  });

  it("sweeps the scan line before handing the view to the garage", async () => {
    const { animate } = stubAnimations();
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

    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/"));
    expect(navigation.refresh).toHaveBeenCalled();
    expect(demoMock).toHaveBeenCalledOnce();

    // The ignition sweep is the animation that travels one viewport height.
    const ignition = animate.mock.calls.find(([keyframes]) =>
      JSON.stringify(keyframes).includes("100vh"),
    );
    expect(ignition).toBeDefined();
  });

  it("hands over immediately, without the sweep, under reduced motion", async () => {
    stubReducedMotion(true);
    const { animate } = stubAnimations();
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

    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/"));
    expect(animate).not.toHaveBeenCalled();
  });

  it("cancels the ignition sweep when the page unmounts mid-handover", async () => {
    const { created } = stubAnimations(() => new Promise<void>(() => {}));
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
    const { unmount } = render(<LoginPage />);
    const entranceAnimations = created.length;

    fireEvent.click(screen.getByRole("button", { name: "Explore demo" }));

    await waitFor(() => expect(created.length).toBeGreaterThan(entranceAnimations));
    const ignition = created[created.length - 1];

    unmount();

    expect(ignition?.cancel).toHaveBeenCalled();
    // Let the cancelled run settle: it must not navigate from the unmounted page.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(navigation.replace).not.toHaveBeenCalled();
  });
});
