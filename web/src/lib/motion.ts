import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { useEffect, useState } from "react";

gsap.registerPlugin(useGSAP);

/**
 * DESIGN.md motion vocabulary, shared by every animated moment. Durations are
 * seconds, matching GSAP. The login entrance stays inside DESIGN.md's 1.2 s
 * budget; `matchMedia` in each scene turns it off for reduced motion.
 */
export const motionPresets = {
  /** Calm ease-out for entrances and reveals. */
  ease: "power3.out",
  /** The outline is a line being drawn, so it eases gently in both directions. */
  drawEase: "power1.inOut",
  login: {
    outline: { duration: 1.1 },
    headline: { duration: 0.42, delay: 0.08, stagger: 0.07 },
    field: { duration: 0.24, delay: 0.16, stagger: 0.07 },
    ignition: { duration: 0.6 },
  },
  /** DESIGN.md "Garage first load": materialize, then the diagnostic sweep.
   *  The whole entrance must finish inside 2 s (motion.test.ts holds the budget). */
  garage: {
    /** Each part pops into place; `spread` is the whole front-to-back stagger. */
    materialize: { spread: 0.45, part: 0.5 },
    /** The sweep front crosses the car after the parts are in place. */
    sweep: { delay: 0.95, travel: 0.7 },
    /** Panel rows rise while the sweep runs; `spread` is shared by every row. */
    rows: { delay: 0.45, duration: 0.32, spread: 0.5 },
    /** Life bars and tank gauges then fill to their value. */
    bar: { delay: 0.6, duration: 0.55 },
    /** The only other loop DESIGN.md allows besides the idle rotation. */
    pulse: { period: 2.4, min: 0.35, max: 0.85 },
  },
  /**
   * DESIGN.md interaction table, excluding the garage entrance: each value is
   * the duration named in the row. `route` is the ceiling for the "≤0.3 s"
   * row, so every route or list change stays inside it.
   */
  interaction: {
    /** Hover: the emissive and outline ease in. */
    hover: 0.15,
    /** Select: camera 0.7 s (in the scene), then the drawer slides in for 0.3 s. */
    drawer: 0.3,
    /** Parts ↔ Fluids: the pill indicator slides and the panel crossfades. */
    pill: 0.4,
    /** Route change and list changes: a short fade and rise, never more than 0.3 s. */
    route: 0.3,
  },
  /**
   * DESIGN.md "Service saved": one second from scan line to rising totals.
   * The steps overlap rather than queue, so the whole moment is the longest
   * step, not the sum (motion.test.ts holds the budget).
   */
  serviceSaved: {
    /** The scan line replays over the stage while the part changes colour. */
    scan: 0.35,
    /** The part's colour eases from its old tone to the new one. */
    color: 0.5,
    /** The panel bar refills to the new service life. */
    bar: 0.4,
    /** Totals count from the previous value to the new one. */
    countUp: 0.9,
  },
} as const;

/** DESIGN.md: input is never blocked, and any of these skips the entrance. */
const SKIP_INPUT_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart"] as const;

/**
 * Fast-forwards an entrance on the first sign of input. Returns the detach
 * function so the listeners live exactly as long as the animation does.
 */
export function attachSkipOnInput(skip: () => void): () => void {
  const handle = () => skip();

  for (const type of SKIP_INPUT_EVENTS) {
    window.addEventListener(type, handle, { passive: true });
  }

  return () => {
    for (const type of SKIP_INPUT_EVENTS) {
      window.removeEventListener(type, handle);
    }
  };
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/** Reads the preferred-motion media query; a missing API means motion is allowed. */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }

  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

/** The live preference, for UI that changes outside a GSAP `matchMedia` setup. */
export function usePrefersReducedMotion(): boolean {
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotion);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") {
      return;
    }

    // The lazy initial value already read the query; only changes arrive here.
    const query = window.matchMedia(REDUCED_MOTION_QUERY);
    const handleChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);

    query.addEventListener("change", handleChange);

    return () => query.removeEventListener("change", handleChange);
  }, []);

  return reducedMotion;
}
