import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  motionPresets,
  playSteps,
  prefersReducedMotion,
  useMotionTimeline,
  usePrefersReducedMotion,
  type MotionStep,
} from "./motion";

type StubAnimation = { cancel: ReturnType<typeof vi.fn>; finished: Promise<void> };

const nativeAnimate = Element.prototype.animate;
const nativeMatchMedia = window.matchMedia;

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

function stubAnimate(finished: () => Promise<void> = () => Promise.resolve()) {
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

function stubMatchMedia(matches: boolean) {
  const addEventListener = vi.fn();
  const removeEventListener = vi.fn();
  const matchMedia = vi.fn((query: string) => ({
    matches,
    media: query,
    onchange: null,
    addEventListener,
    removeEventListener,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));

  window.matchMedia = matchMedia as unknown as typeof window.matchMedia;

  return { matchMedia, addEventListener };
}

const target = () => document.createElement("div");

function step(): MotionStep {
  return {
    target: target(),
    keyframes: [{ opacity: 0 }, { opacity: 1 }],
    duration: 200,
    delay: 50,
    easing: "linear",
  };
}

describe("playSteps", () => {
  it("starts one animation per step with the step's timing", () => {
    const { animate } = stubAnimate();

    playSteps([step(), step()]);

    expect(animate).toHaveBeenCalledTimes(2);
    expect(animate.mock.calls[0]?.[1]).toMatchObject({
      duration: 200,
      delay: 50,
      easing: "linear",
      // Holds the first keyframe through the delay so a staggered element
      // never flashes its finished state before its turn.
      fill: "backwards",
    });
  });

  it("cancels every animation it started", () => {
    const { created } = stubAnimate();

    const run = playSteps([step(), step()]);
    run.cancel();

    expect(created).toHaveLength(2);
    for (const animation of created) {
      expect(animation.cancel).toHaveBeenCalledOnce();
    }
  });

  it("settles finished even when an animation is cancelled", async () => {
    stubAnimate(() => Promise.reject(new Error("cancelled")));

    await expect(playSteps([step()]).finished).resolves.toBeUndefined();
  });

  it("is a no-op where the Web Animations API is missing", async () => {
    Reflect.deleteProperty(Element.prototype, "animate");

    const run = playSteps([step()]);
    run.cancel();

    await expect(run.finished).resolves.toBeUndefined();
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

  it("is exposed as a live preference for later handovers", () => {
    stubMatchMedia(true);

    const { result } = renderHook(() => usePrefersReducedMotion());

    expect(result.current).toBe(true);
  });
});

describe("useMotionTimeline", () => {
  it("plays the timeline on mount and cancels it on unmount", () => {
    const { created } = stubAnimate();
    const element = target();

    const { unmount } = renderHook(() =>
      useMotionTimeline(() => [
        { target: element, keyframes: [{ opacity: 0 }, { opacity: 1 }], duration: 100 },
      ]),
    );

    expect(created).toHaveLength(1);
    expect(created[0]?.cancel).not.toHaveBeenCalled();

    unmount();

    expect(created[0]?.cancel).toHaveBeenCalledOnce();
  });

  it("keeps the login entrance inside the DESIGN.md budget", () => {
    const { outline, headline, field } = motionPresets.login;
    const lastField = field.delay + field.stagger * 4 + field.duration;

    expect(outline.duration).toBeLessThanOrEqual(1200);
    expect(headline.delay + headline.duration).toBeLessThanOrEqual(1200);
    expect(lastField).toBeLessThanOrEqual(1200);
    expect(motionPresets.login.ignition.duration).toBe(600);
  });
});
