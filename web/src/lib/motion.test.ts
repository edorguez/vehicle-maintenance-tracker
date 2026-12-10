import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { motionPresets, prefersReducedMotion, usePrefersReducedMotion } from "./motion";

const nativeMatchMedia = window.matchMedia;

afterEach(() => {
  if (nativeMatchMedia) {
    window.matchMedia = nativeMatchMedia;
  } else {
    Reflect.deleteProperty(window, "matchMedia");
  }
});

function stubMatchMedia(matches: boolean) {
  const matchMedia = vi.fn((query: string) => ({
    matches,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));

  window.matchMedia = matchMedia as unknown as typeof window.matchMedia;

  return { matchMedia };
}

describe("motionPresets.login", () => {
  it("keeps every entrance step inside DESIGN.md's 1.2 s budget", () => {
    const { outline, headline, field, ignition } = motionPresets.login;
    const headlineEnd = headline.delay + headline.stagger + headline.duration;
    const fieldEnd = field.delay + field.stagger * 3 + field.duration;

    expect(outline.duration).toBeLessThanOrEqual(1.2);
    expect(headlineEnd).toBeLessThanOrEqual(1.2);
    expect(fieldEnd).toBeLessThanOrEqual(1.2);
    expect(ignition.duration).toBe(0.6);
  });
});

describe("prefersReducedMotion", () => {
  it("reads the reduced-motion media query", () => {
    const { matchMedia } = stubMatchMedia(true);

    expect(prefersReducedMotion()).toBe(true);
    expect(matchMedia).toHaveBeenCalledWith("(prefers-reduced-motion: reduce)");
  });

  it("reports no preference when the media query API is missing", () => {
    Reflect.deleteProperty(window, "matchMedia");

    expect(prefersReducedMotion()).toBe(false);
  });
});

describe("usePrefersReducedMotion", () => {
  it("returns the current preference on first render", () => {
    stubMatchMedia(true);

    const { result } = renderHook(() => usePrefersReducedMotion());

    expect(result.current).toBe(true);
  });
});
