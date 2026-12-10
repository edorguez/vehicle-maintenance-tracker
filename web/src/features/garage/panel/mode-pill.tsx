"use client";

import { useRef } from "react";
import { useGarageStore, type PanelMode } from "../store";

const modes: readonly { value: PanelMode; label: string }[] = [
  { value: "parts", label: "Parts" },
  { value: "fluids", label: "Fluids" },
];

/**
 * US-8. A two-option radio group rather than a tab list: it is a mode switch,
 * not navigation. Native radios are not used because the open build has no
 * dependency for their keyboard emulation in tests, so this follows the WAI-ARIA
 * radio group pattern directly: roving tab stop, arrows select, Home/End jump.
 */
export function ModePill() {
  const mode = useGarageStore((state) => state.mode);
  const setMode = useGarageStore((state) => state.setMode);
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);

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
      role="radiogroup"
      aria-label="Show parts or fluids"
      className="inline-flex items-center gap-0.5 rounded-control border border-line bg-panel p-0.5"
    >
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
            className={`rounded-control px-4 py-1 text-meta ${
              checked
                ? "bg-scan font-semibold text-bay"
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
