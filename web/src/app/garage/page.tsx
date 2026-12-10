"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import {
  findComponent,
  garageComponents,
  statusDisplay,
  type ComponentKey,
} from "@/features/garage/catalog";
import { useGarageStore } from "@/features/garage/store";

const CarStage = dynamic(() => import("@/features/garage/three/car-stage"), {
  ssr: false,
  loading: () => (
    <p role="status" className="p-6 text-meta text-ink-muted">
      Loading the 3D car…
    </p>
  ),
});

function displayFor(key: ComponentKey) {
  return statusDisplay[findComponent(key).status ?? "untracked"];
}

export default function GaragePage() {
  const selectedKey = useGarageStore((state) => state.selectedKey);
  const hoveredKey = useGarageStore((state) => state.hoveredKey);
  const select = useGarageStore((state) => state.select);
  const hover = useGarageStore((state) => state.hover);
  const hovered = hoveredKey ? findComponent(hoveredKey) : null;
  const selected = selectedKey ? findComponent(selectedKey) : null;

  return (
    <main className="min-h-dvh bg-bay text-ink">
      <header className="flex items-center justify-between border-b border-line px-6 py-4">
        <p className="font-display text-title">Vehicle Maintenance Tracker</p>
        <Link
          href="/"
          className="text-meta text-ink-muted underline underline-offset-4 hover:text-ink"
        >
          Home
        </Link>
      </header>

      <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:p-6">
        <section aria-labelledby="garage-heading" className="min-w-0">
          <h1 id="garage-heading" className="font-display text-heading">
            Garage
          </h1>
          <p className="mt-1 text-meta text-ink-muted">
            Spike fixture. Statuses are fake until the health API lands.
          </p>

          <div
            className="relative mt-4 h-[45vh] min-h-[360px] overflow-hidden rounded-panel border border-line bg-panel lg:h-[60vh]"
            onPointerLeave={() => hover(null)}
          >
            <div aria-hidden="true" className="h-full w-full">
              <CarStage />
            </div>
            <p className="sr-only">
              Interactive 3D car. Rotate and zoom with the mouse. The component list has the
              same information and works with a keyboard.
            </p>

            {hovered ? (
              <p className="pointer-events-none absolute left-4 top-4 rounded-control border border-line bg-bay/90 px-3 py-2 text-meta">
                <span className="font-semibold">{hovered.name}</span>{" "}
                <span className={displayFor(hovered.key).textClass}>
                  {displayFor(hovered.key).symbol} {displayFor(hovered.key).label}
                </span>
              </p>
            ) : null}
          </div>
        </section>

        <section
          aria-labelledby="components-heading"
          className="rounded-panel border border-line bg-panel p-4"
        >
          <h2 id="components-heading" className="font-display text-title">
            Components
          </h2>
          <p className="mt-1 text-meta text-ink-muted">
            Every part, fluid and untracked component is selectable.
          </p>

          <ul className="mt-4 space-y-1">
            {garageComponents.map((component) => {
              const display = statusDisplay[component.status ?? "untracked"];
              const isSelected = selectedKey === component.key;

              return (
                <li key={component.key}>
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => select(component.key)}
                    onPointerEnter={() => hover(component.key)}
                    onPointerLeave={() => hover(null)}
                    onFocus={() => hover(component.key)}
                    onBlur={() => hover(null)}
                    className={`flex w-full items-center gap-2 rounded-control border px-3 py-2 text-left text-body ${
                      isSelected
                        ? "border-scan bg-bay"
                        : "border-transparent hover:border-line hover:bg-bay/60"
                    }`}
                  >
                    <span aria-hidden="true" className={display.textClass}>
                      {display.symbol}
                    </span>
                    <span>{component.name}</span>
                    <span className={`ml-auto text-meta ${display.textClass}`}>
                      {display.label}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <p aria-live="polite" className="mt-4 border-t border-line pt-3 text-meta">
            {selected
              ? `Selected: ${selected.name} — ${displayFor(selected.key).label}`
              : "Select a component to inspect it."}
          </p>
        </section>
      </div>
    </main>
  );
}
