import { render } from "@testing-library/react";
import { gsap } from "gsap";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RouteFade } from "./route-fade";

const navigation = vi.hoisted(() => ({ value: "/garage" }));

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.value,
}));

const nativeMatchMedia = window.matchMedia;

afterEach(() => {
  window.matchMedia = nativeMatchMedia;
  navigation.value = "/garage";
});

function stubReducedMotion(reduced: boolean) {
  window.matchMedia = vi.fn((query: string) => ({
    matches:
      query === "(prefers-reduced-motion: reduce)"
        ? reduced
        : query === "(prefers-reduced-motion: no-preference)"
          ? !reduced
          : false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

describe("RouteFade", () => {
  it("fades and rises the page content on a route change and cleans up on unmount", () => {
    const { container, unmount } = render(<RouteFade>garage</RouteFade>);
    const content = container.firstElementChild as Element;

    expect(gsap.getTweensOf(content)).not.toHaveLength(0);

    unmount();

    expect(gsap.getTweensOf(content)).toHaveLength(0);
  });

  it("clears the rise transform afterwards so fixed overlays keep the viewport", () => {
    const { container } = render(<RouteFade>garage</RouteFade>);
    const content = container.firstElementChild as HTMLElement;
    const [tween] = gsap.getTweensOf(content);

    expect(tween).toBeDefined();

    // Finish the moment the way the browser would; the wrapper must not keep a
    // non-none transform, or a fixed drawer/dialog would anchor to it.
    tween?.progress(1);

    expect(content.style.transform).toBe("");
  });

  it("shows the page at once under reduced motion", () => {
    stubReducedMotion(true);

    const { container, getByText } = render(<RouteFade>garage</RouteFade>);
    const content = container.firstElementChild as Element;

    expect(getByText("garage")).toBeInTheDocument();
    expect(gsap.getTweensOf(content)).toHaveLength(0);
  });
});
