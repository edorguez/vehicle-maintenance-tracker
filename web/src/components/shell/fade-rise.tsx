"use client";

import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { useRef, type ReactNode } from "react";
import { motionPresets } from "@/lib/motion";

type FadeRiseProps = {
  /** Change this to replay the fade and rise (a route, a filter set, a page). */
  resetKey: string;
  children: ReactNode;
  className?: string;
};

/**
 * DESIGN.md "Route change, list changes": a short fade and rise (≤ 0.3 s)
 * whenever the key changes. Reduced motion gets the new content at once.
 *
 * The tween moves the wrapper with `y`, and a browser keeps the resulting
 * transform on the element after the tween. A non-`none` transform makes the
 * wrapper the containing block for `position: fixed` descendants, so drawers
 * and dialogs would anchor to this box instead of the viewport. The transform
 * is therefore cleared as soon as the rise finishes (and on unmount).
 */
export function FadeRise({ resetKey, children, className }: FadeRiseProps) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const node = ref.current;

      if (node === null) {
        return;
      }

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          node,
          { opacity: 0, y: 8 },
          {
            opacity: 1,
            y: 0,
            duration: motionPresets.interaction.route,
            ease: motionPresets.ease,
            overwrite: true,
            onComplete: () => gsap.set(node, { clearProps: "transform" }),
          },
        );
      });

      return () => gsap.set(node, { clearProps: "transform" });
    },
    { dependencies: [resetKey], scope: ref },
  );

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
