import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  attachSkipOnInput,
  motionPresets,
  prefersReducedMotion,
  usePrefersReducedMotion,
} from "./motion";

/** DESIGN.md's budget for the whole garage entrance, in seconds. */
const GARAGE_BUDGET_SECONDS = 2;

/** The wall clock the entrance needs: the longest of its four steps. */
function garageEntranceSeconds(): number {
  const { materialize, sweep, rows, bar } = motionPresets.garage;

  return Math.max(
    materialize.spread + materialize.part,
    sweep.delay + sweep.travel,
    rows.delay + rows.spread + rows.duration,
    bar.delay + bar.duration,
  );
}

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

describe("motionPresets.garage", () => {
  it("finishes the whole entrance inside DESIGN.md's 2 s budget", () => {
    expect(garageEntranceSeconds()).toBeLessThanOrEqual(GARAGE_BUDGET_SECONDS);
  });

  it("materializes before the diagnostic sweep colours the parts", () => {
    const { materialize, sweep } = motionPresets.garage;
    const materializeEnd = materialize.spread + materialize.part;

    expect(sweep.delay).toBeGreaterThanOrEqual(materializeEnd);
    expect(sweep.travel).toBeGreaterThan(0);
  });

  it("pulses Needs repair between two visible intensities", () => {
    const { pulse } = motionPresets.garage;

    expect(pulse.min).toBeGreaterThan(0);
    expect(pulse.max).toBeGreaterThan(pulse.min);
    expect(pulse.period).toBeGreaterThan(1);
  });
});

describe("motionPresets.interaction", () => {
  it("uses the DESIGN.md durations for hover, select, pill and route changes", () => {
    const { hover, drawer, pill, route } = motionPresets.interaction;

    expect(hover).toBe(0.15);
    expect(drawer).toBe(0.3);
    expect(pill).toBe(0.4);
    // DESIGN.md caps route and list changes at 0.3 s.
    expect(route).toBeLessThanOrEqual(0.3);
  });
});

describe("motionPresets.serviceSaved", () => {
  it("keeps the whole service-saved moment inside DESIGN.md's 1 s", () => {
    const { scan, color, bar, countUp } = motionPresets.serviceSaved;
    // The steps run together, so the moment is as long as its longest step.
    const longest = Math.max(scan, color, bar, countUp);

    expect(longest).toBeLessThanOrEqual(1);
    // Every step does something, so none is a no-op placeholder.
    expect(scan).toBeGreaterThan(0);
    expect(color).toBeGreaterThan(0);
    expect(bar).toBeGreaterThan(0);
    expect(countUp).toBeGreaterThan(0);
  });
});

describe("attachSkipOnInput", () => {
  it("skips the entrance on the first pointer, key, wheel or touch input", () => {
    const skip = vi.fn();
    const detach = attachSkipOnInput(skip);

    for (const type of ["pointerdown", "keydown", "wheel", "touchstart"]) {
      window.dispatchEvent(new Event(type));
    }

    expect(skip).toHaveBeenCalledTimes(4);

    detach();
    window.dispatchEvent(new Event("keydown"));

    expect(skip).toHaveBeenCalledTimes(4);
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
