"use client";

import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { useRef, useState } from "react";
import { motionPresets, usePrefersReducedMotion } from "@/lib/motion";

/** The animated span carries its own running number, so GSAP can read it. */
type CountingNode = HTMLSpanElement & { count?: number };

type CountUpProps = {
  /** The value to display. It can arrive as a JSON number or string decimal. */
  value: number | string;
  /** Formats a mid-animation number exactly like the final value. */
  format: (value: number) => string;
  className?: string;
};

/**
 * DESIGN.md "Service saved": totals count up instead of jumping. It eases from
 * whatever number is on screen to the new one. A first render shows the final
 * value at once, so a route never flashes a fake zero; reduced motion sets the
 * new value immediately.
 */
export function CountUp({ value, format, className }: CountUpProps) {
  const ref = useRef<CountingNode>(null);
  const target = Number(value);
  const [display, setDisplay] = useState(target);
  // The value the readout has settled on; read only inside effects and
  // callbacks, never during render.
  const shown = useRef(target);
  const reducedMotion = usePrefersReducedMotion();

  useGSAP(
    () => {
      const node = ref.current;

      if (node === null) {
        return;
      }

      const from = shown.current;

      if (reducedMotion || from === target) {
        shown.current = target;
        setDisplay(target);
        return;
      }

      // `count` is a plain numeric property on the span rather than a CSS
      // value, so GSAP can tween it and onUpdate re-renders the running total.
      node.count = from;

      gsap.to(node, {
        count: target,
        duration: motionPresets.serviceSaved.countUp,
        ease: motionPresets.ease,
        onUpdate: () => setDisplay(node.count ?? target),
        onComplete: () => {
          shown.current = target;
          setDisplay(target);
        },
      });
    },
    { dependencies: [target, reducedMotion] },
  );

  return (
    <span ref={ref} className={className}>
      {format(display)}
    </span>
  );
}
