"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { FadeRise } from "./fade-rise";

/**
 * DESIGN.md "Route change": the page under the shell fades and rises (≤ 0.3 s)
 * when the route changes. It runs on the content only, so the header stays put.
 * The shared FadeRise clears its transform afterwards so fixed overlays stay
 * anchored to the viewport.
 */
export function RouteFade({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return <FadeRise resetKey={pathname}>{children}</FadeRise>;
}
