"use client";

import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { usePathname } from "next/navigation";
import { useRef, type ReactNode } from "react";
import { motionPresets } from "@/lib/motion";

/**
 * DESIGN.md "Route change": a short fade and rise (≤ 0.3 s) when the page under
 * the shell changes. It runs on the content only, so the header stays put.
 * Reduced motion gets the new page at once.
 */
export function RouteFade({ children }: { children: ReactNode }) {
  const pathname = usePathname();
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
          { autoAlpha: 0, y: 8 },
          {
            autoAlpha: 1,
            y: 0,
            duration: motionPresets.interaction.route,
            ease: motionPresets.ease,
            overwrite: true,
          },
        );
      });
    },
    { dependencies: [pathname], scope: ref },
  );

  return <div ref={ref}>{children}</div>;
}
