import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { gsap } from "gsap";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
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

const nativeMatchMedia = window.matchMedia;

const demoUser = {
  id: "019b0000-0000-7000-8000-000000000000",
  email: "demo@example.com",
  displayName: "Demo Driver",
  hasVehicle: true,
  isDemo: true,
};

beforeAll(() => {
  // jsdom has no SVG measuring, which DrawSVG uses for the outline.
  Object.defineProperty(SVGElement.prototype, "getTotalLength", {
    configurable: true,
    value: () => 100,
  });
  Object.defineProperty(SVGElement.prototype, "getBBox", {
    configurable: true,
    value: () => ({ x: 0, y: 0, width: 100, height: 50 }),
  });
});

afterAll(() => {
  Reflect.deleteProperty(SVGElement.prototype, "getTotalLength");
  Reflect.deleteProperty(SVGElement.prototype, "getBBox");
});

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  if (nativeMatchMedia) {
    window.matchMedia = nativeMatchMedia;
  } else {
    Reflect.deleteProperty(window, "matchMedia");
  }
});

/** gsap.matchMedia asks for both queries; answer each one consistently. */
function stubMotionPreference(reduced: boolean) {
  window.matchMedia = vi.fn((query: string) => ({
    matches: query === "(prefers-reduced-motion: reduce)" ? reduced : !reduced,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

function sceneOf(container: HTMLElement) {
  const scene = container.querySelector<HTMLElement>("[data-motion]");
  if (!scene) {
    throw new Error("The login scene must own the motion attribute");
  }
  return scene;
}

describe("LoginPage", () => {
  beforeEach(() => stubMotionPreference(false));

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
    // The prerendered scene holds its first frame until the timeline owns it.
    expect(sceneOf(container)).toHaveAttribute("data-motion", "running");
  });

  it("keeps the form usable while the entrance timeline runs", () => {
    const { container } = render(<LoginPage />);
    const outlinePath = container.querySelector("[data-draw]");

    expect(outlinePath).not.toBeNull();
    expect(gsap.getTweensOf(outlinePath as Element).length).toBeGreaterThan(0);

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
    stubMotionPreference(true);
    const { container } = render(<LoginPage />);

    expect(sceneOf(container)).toHaveAttribute("data-motion", "done");
    const outlinePath = container.querySelector("[data-draw]");
    expect(gsap.getTweensOf(outlinePath as Element)).toHaveLength(0);
    // SplitText never ran, so the heading keeps its plain readable text.
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Sign in");
  });

  it("cancels the entrance timeline when the route unmounts the page", () => {
    const { container, unmount } = render(<LoginPage />);
    const outlinePath = container.querySelector("[data-draw]") as Element;

    expect(gsap.getTweensOf(outlinePath).length).toBeGreaterThan(0);

    unmount();

    expect(gsap.getTweensOf(outlinePath)).toHaveLength(0);
  });

  it("shows the generic API message when credentials are rejected and re-enables the form", async () => {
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
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Explore demo" })).toBeEnabled();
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

  it("re-enables Explore demo when the demo sign-in fails", async () => {
    demoMock.mockResolvedValue({
      ok: false,
      status: 404,
      problem: { message: "The demo is unavailable right now.", fieldErrors: {} },
    });
    render(<LoginPage />);

    fireEvent.click(screen.getByRole("button", { name: "Explore demo" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The demo is unavailable right now.",
    );
    expect(screen.getByRole("button", { name: "Explore demo" })).toBeEnabled();
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("sweeps the scan line with the form disabled, then hands over to the garage", async () => {
    demoMock.mockResolvedValue({ ok: true, user: demoUser });
    const { container } = render(<LoginPage />);
    const scanLine = container.querySelector("[data-scan-line]") as Element;

    fireEvent.click(screen.getByRole("button", { name: "Explore demo" }));

    await waitFor(() => expect(gsap.getTweensOf(scanLine).length).toBeGreaterThan(0));
    expect(screen.getByRole("button", { name: "Explore demo" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeDisabled();

    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/"), {
      timeout: 3000,
    });
    expect(navigation.refresh).toHaveBeenCalled();
    expect(demoMock).toHaveBeenCalledOnce();
  });

  it("cancels the sweep and stays on the page when unmounted mid-handover", async () => {
    demoMock.mockResolvedValue({ ok: true, user: demoUser });
    const { container, unmount } = render(<LoginPage />);
    const scanLine = container.querySelector("[data-scan-line]") as Element;

    fireEvent.click(screen.getByRole("button", { name: "Explore demo" }));
    await waitFor(() => expect(gsap.getTweensOf(scanLine).length).toBeGreaterThan(0));

    unmount();

    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(gsap.getTweensOf(scanLine)).toHaveLength(0);
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("hands over immediately, without the sweep, under reduced motion", async () => {
    stubMotionPreference(true);
    demoMock.mockResolvedValue({ ok: true, user: demoUser });
    const { container } = render(<LoginPage />);
    const scanLine = container.querySelector("[data-scan-line]") as Element;

    fireEvent.click(screen.getByRole("button", { name: "Explore demo" }));

    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/"));
    expect(navigation.refresh).toHaveBeenCalled();
    expect(gsap.getTweensOf(scanLine)).toHaveLength(0);
  });
});
