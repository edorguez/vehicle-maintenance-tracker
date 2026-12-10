import { useEffect, useRef, useState } from "react";

/**
 * DESIGN.md specifies GSAP; it is not an installed dependency and adding one is
 * an ask-first change, so the same timings run on the browser's Web Animations
 * API instead. Every preset lives here so the login, garage and drawer motion
 * share one vocabulary and a later GSAP adoption touches one file.
 *
 * Source: https://developer.mozilla.org/en-US/docs/Web/API/Element/animate
 */

/** Durations are milliseconds. DESIGN.md keeps the login entrance under 1.2 s. */
export const motionPresets = {
  /** Calm ease-out for entrances and reveals. */
  ease: "cubic-bezier(0.22, 1, 0.36, 1)",
  /** The scan sweep reads as a scan, so it moves at a constant speed. */
  linear: "linear",
  login: {
    outline: { duration: 1100 },
    headline: { duration: 420, delay: 80, stagger: 70 },
    field: { duration: 240, delay: 160, stagger: 70 },
    ignition: { duration: 600 },
  },
} as const;

export type MotionStep = {
  target: Element;
  keyframes: Keyframe[];
  duration: number;
  delay?: number;
  easing?: string;
};

export type MotionRun = {
  /** Resolves once every step has finished or been cancelled; never rejects. */
  finished: Promise<void>;
  cancel: () => void;
};

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/** Reads the preferred-motion media query; a missing API means motion is allowed. */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }

  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

/** The live preference, so a handover started later can check it at click time. */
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

/**
 * Starts every step and returns one handle for the group. `fill: "backwards"`
 * holds the first keyframe through a step's delay, so a staggered element never
 * flashes its finished state before its turn. When the run finishes or is
 * cancelled the element falls back to its stylesheet state, which is exactly the
 * finished look — so a page with no Web Animations API simply renders statically.
 */
export function playSteps(steps: readonly MotionStep[]): MotionRun {
  const animations: Animation[] = [];

  for (const step of steps) {
    if (typeof step.target.animate !== "function") {
      continue;
    }

    try {
      animations.push(
        step.target.animate(step.keyframes, {
          duration: step.duration,
          delay: step.delay ?? 0,
          easing: step.easing ?? motionPresets.ease,
          fill: "backwards",
        }),
      );
    } catch {
      // Invalid keyframes must never block the page; the CSS state is the end state.
    }
  }

  return {
    finished: Promise.all(
      animations.map((animation) => animation.finished.catch(() => undefined)),
    ).then(() => undefined),
    cancel: () => {
      for (const animation of animations) {
        animation.cancel();
      }
    },
  };
}

/**
 * Plays an entrance timeline once on mount and cancels every animation on
 * unmount, so a route change cannot leave a tween running on a detached node.
 * The builder is captured in a ref because it reads layout refs: restarting it
 * on re-render would replay the entrance.
 */
export function useMotionTimeline(build: () => readonly MotionStep[]): void {
  const buildRef = useRef(build);
  const runRef = useRef<MotionRun | null>(null);

  useEffect(() => {
    runRef.current = playSteps(buildRef.current());

    return () => {
      runRef.current?.cancel();
      runRef.current = null;
    };
  }, []);
}
