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
} as const;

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
