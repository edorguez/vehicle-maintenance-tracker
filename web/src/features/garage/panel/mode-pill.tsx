"use client";

import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { Flip } from "gsap/Flip";
import { useRef } from "react";
import { motionPresets, usePrefersReducedMotion } from "@/lib/motion";
import { useGarageStore, type PanelMode } from "../store";

gsap.registerPlugin(Flip);

const modes: readonly { value: PanelMode; label: string }[] = [
  { value: "parts", label: "Parts" },
  { value: "fluids", label: "Fluids" },
];

/**
 * US-8. A two-option radio group rather than a tab list: it is a mode switch,
 * not navigation. Native radios are not used because the open build has no
 * dependency for their keyboard emulation in tests, so this follows the WAI-ARIA
 * radio group pattern directly: roving tab stop, arrows select, Home/End jump.
 *
 * DESIGN.md "Parts ↔ Fluids": a single indicator slides between the options
 * (0.4 s). Flip.fit moves the already-rendered indicator onto the active
 * button, so the pill keeps one measure of truth (the buttons) and the
 * indicator added no layout of its own.
 */
export function ModePill() {
  const mode = useGarageStore((state) => state.mode);
  const setMode = useGarageStore((state) => state.setMode);
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  useGSAP(
    () => {
      const indicator = indicatorRef.current;
      const active = buttons.current[modes.findIndex((item) => item.value === mode)];

      if (indicator === null || !active) {
        return;
      }

      // A zero-width button means no layout yet (an SSR-like environment), so
      // there is nothing to fit; the indicator stays put until layout exists.
      if (active.offsetWidth === 0) {
        return;
      }

      // Flip remembers the indicator's old box and eases it onto the new
      // button; reduced motion snaps it there with a zero duration.
      Flip.fit(indicator, active, {
        duration: reducedMotion ? 0 : motionPresets.interaction.pill,
        ease: motionPresets.ease,
      });
    },
    { dependencies: [mode, reducedMotion], scope: containerRef },
  );

  function select(index: number) {
    const next = modes[index];

    if (!next) {
      return;
    }

    setMode(next.value);
    buttons.current[index]?.focus();
  }

  function handleKeyDown(event: React.KeyboardEvent, index: number) {
    const last = modes.length - 1;

    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        event.preventDefault();
        select(index === last ? 0 : index + 1);
        break;
      case "ArrowLeft":
      case "ArrowUp":
        event.preventDefault();
        select(index === 0 ? last : index - 1);
        break;
      case "Home":
        event.preventDefault();
        select(0);
        break;
      case "End":
        event.preventDefault();
        select(last);
        break;
    }
  }

  return (
    <div
      ref={containerRef}
      role="radiogroup"
      aria-label="Show parts or fluids"
      className="relative inline-flex items-center gap-0.5 rounded-control border border-line bg-panel p-0.5"
    >
      <span
        ref={indicatorRef}
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0.5 h-[calc(100%-0.25rem)] w-0 rounded-control bg-scan"
      />
      {modes.map((item, index) => {
        const checked = mode === item.value;

        return (
          <button
            key={item.value}
            ref={(node) => {
              buttons.current[index] = node;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => setMode(item.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={`relative z-10 rounded-control px-4 py-1 text-meta ${
              checked
                ? "font-semibold text-bay"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
