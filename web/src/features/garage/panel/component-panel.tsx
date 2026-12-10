"use client";

import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { useRef } from "react";
import type {
  ComponentHealthResponse,
  HealthResponse,
} from "@/lib/api-client";
import { formatMileage, formatRecordDate } from "@/lib/format";
import { motionPresets } from "@/lib/motion";
import { isComponentKey } from "../catalog";
import { displayForStatus } from "../status";
import { useGarageStore } from "../store";

type ComponentPanelProps = {
  health: HealthResponse | null;
  pending: boolean;
  problem: string | null;
  onRetry: () => void;
};

/**
 * SPEC.md: every list has loading, empty and error states. The panel is also
 * the keyboard and screen-reader equivalent of the 3D car (DESIGN.md), so the
 * rows are buttons and the status text is never left to colour alone.
 */
export function ComponentPanel({ health, pending, problem, onRetry }: ComponentPanelProps) {
  const mode = useGarageStore((state) => state.mode);
  const contentRef = useRef<HTMLDivElement>(null);
  const firstMode = useRef(true);

  // DESIGN.md "Parts ↔ Fluids": the panel crossfades while the pill indicator
  // slides. The first render is the entrance's job, not a crossfade, so it is
  // skipped; reduced motion swaps the content with no fade.
  useGSAP(
    () => {
      const node = contentRef.current;

      if (node === null) {
        return;
      }

      if (firstMode.current) {
        firstMode.current = false;
        return;
      }

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          node,
          { opacity: 0, y: 4 },
          {
            opacity: 1,
            y: 0,
            duration: motionPresets.interaction.pill,
            ease: motionPresets.ease,
            overwrite: true,
          },
        );
      });
    },
    { dependencies: [mode], scope: contentRef },
  );

  return (
    <section
      aria-labelledby="components-heading"
      className="rounded-panel border border-line bg-panel p-4"
    >
      <h2 id="components-heading" className="font-display text-title">
        Components
      </h2>
      <p className="mt-1 text-meta text-ink-muted">
        {mode === "parts"
          ? "Parts with service life left, plus untracked components."
          : "Fluids by service life left, not by fluid level."}
      </p>

      <div ref={contentRef}>
        {pending ? (
          <p role="status" className="mt-4 text-meta text-ink-muted">
            Loading component statuses…
          </p>
        ) : problem !== null ? (
          <div
            role="alert"
            className="mt-4 rounded-panel border border-alert/60 bg-alert/10 p-4"
          >
            <p className="text-body text-alert">{problem}</p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 rounded-control border border-line px-3 py-1.5 text-meta text-ink"
            >
              Try again
            </button>
          </div>
        ) : (
          <PanelBody health={health} mode={mode} onRetry={onRetry} />
        )}
      </div>
    </section>
  );
}

function PanelBody({
  health,
  mode,
  onRetry,
}: {
  health: HealthResponse | null;
  mode: "parts" | "fluids";
  onRetry: () => void;
}) {
  // A key the client catalog does not know would make the 3D layer throw, so it
  // is skipped here rather than stored as the selection.
  const components = (health?.components ?? []).filter((component) =>
    isComponentKey(component.key),
  );

  if (components.length === 0) {
    return (
      <div className="mt-4 rounded-control border border-line bg-bay p-3">
        <p className="text-meta">No component statuses are available.</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 rounded-control border border-line px-3 py-1.5 text-meta text-ink"
        >
          Try again
        </button>
      </div>
    );
  }

  const tracked = components.filter((component) => component.group !== "untracked");
  // docs/domain.md: every tracked component is No data until a service record
  // gives it a service point, which is exactly the new-account state (SPEC.md).
  const isFirstService = tracked.length > 0 && tracked.every((component) => component.status === "NoData");

  return (
    <>
      {isFirstService ? (
        <p className="mt-4 rounded-control border border-line bg-bay px-3 py-2 text-meta">
          No service history yet. Log your first service to start the service-life
          bars.
        </p>
      ) : null}

      {mode === "parts" ? (
        <ul className="mt-4 space-y-1">
          {components
            .filter((component) => component.group === "part")
            .map((component) => (
              <li key={component.key} data-entrance-row>
                <ComponentRow component={component} />
              </li>
            ))}
          {components
            .filter((component) => component.group === "untracked")
            .map((component) => (
              <li key={component.key} data-entrance-row>
                <ComponentRow component={component} />
              </li>
            ))}
        </ul>
      ) : (
        <ul className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {components
            .filter((component) => component.group === "fluid")
            .map((component) => (
              <li key={component.key} data-entrance-row>
                <FluidGauge component={component} />
              </li>
            ))}
        </ul>
      )}
    </>
  );
}

function useSelectHandlers(key: string) {
  const selectedKey = useGarageStore((state) => state.selectedKey);
  const hoveredKey = useGarageStore((state) => state.hoveredKey);
  const select = useGarageStore((state) => state.select);
  const hover = useGarageStore((state) => state.hover);
  const componentKey = isComponentKey(key) ? key : null;

  return {
    selected: componentKey !== null && selectedKey === componentKey,
    hovered: componentKey !== null && hoveredKey === componentKey,
    select: (trigger?: HTMLElement | null) => {
      if (componentKey !== null) {
        select(componentKey, trigger ?? null);
      }
    },
    hoverIn: () => {
      if (componentKey !== null) {
        hover(componentKey);
      }
    },
    hoverOut: () => hover(null),
  };
}

function ComponentRow({ component }: { component: ComponentHealthResponse }) {
  const display = displayForStatus(component.status);
  const row = useSelectHandlers(component.key);
  const untracked = component.group === "untracked";
  const life = serviceLife(component.lifeRemaining);

  return (
    <button
      type="button"
      aria-current={row.selected ? "true" : undefined}
      onClick={(event) => row.select(event.currentTarget)}
      onPointerEnter={row.hoverIn}
      onPointerLeave={row.hoverOut}
      onFocus={row.hoverIn}
      onBlur={row.hoverOut}
      className={`grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 rounded-control border px-3 py-2 text-left ${
        row.selected
          ? "border-scan bg-bay"
          : row.hovered
            ? "border-line bg-bay/60"
            : "border-transparent hover:border-line hover:bg-bay/60"
      }`}
    >
      <span aria-hidden="true" className={display.textClass}>
        {display.symbol}
      </span>

      <span className="min-w-0">
        <span className="block truncate text-meta">{component.name}</span>
        <span className="block truncate font-mono text-label text-ink-muted tabular-nums">
          {dueText(component)}
        </span>
      </span>

      <span className="flex items-center gap-2">
        {untracked || life === null ? null : (
          <span
            aria-hidden="true"
            data-testid="life-bar"
            className="h-1.5 w-20 overflow-hidden rounded-control bg-line/70"
          >
            <span
              data-entrance-bar="x"
              data-component-bar={component.key}
              data-component-axis="width"
              className={`block h-full ${display.barClass}`}
              style={{ width: `${life}%` }}
            />
          </span>
        )}
        <span className={`text-meta ${display.textClass}`}>{display.label}</span>
        {untracked || life === null ? null : (
          <span className="sr-only">{life}% service life left</span>
        )}
      </span>
    </button>
  );
}

function FluidGauge({ component }: { component: ComponentHealthResponse }) {
  const display = displayForStatus(component.status);
  const row = useSelectHandlers(component.key);
  const life = serviceLife(component.lifeRemaining);

  return (
    <button
      type="button"
      aria-current={row.selected ? "true" : undefined}
      onClick={(event) => row.select(event.currentTarget)}
      onPointerEnter={row.hoverIn}
      onPointerLeave={row.hoverOut}
      onFocus={row.hoverIn}
      onBlur={row.hoverOut}
      className={`flex w-full items-start gap-3 rounded-control border p-3 text-left ${
        row.selected
          ? "border-scan bg-bay"
          : row.hovered
            ? "border-line bg-bay/60"
            : "border-transparent hover:border-line hover:bg-bay/60"
      }`}
    >
      <span
        aria-hidden="true"
        className="relative flex h-20 w-9 shrink-0 items-end overflow-hidden rounded-control border border-line bg-bay"
      >
        {life === null ? null : (
          <span
            data-entrance-bar="y"
            data-component-bar={component.key}
            data-component-axis="height"
            className={`w-full ${display.barClass}`}
            style={{ height: `${life}%` }}
          />
        )}
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="truncate text-meta">{component.name}</span>
          <span className={`shrink-0 text-meta ${display.textClass}`}>
            <span aria-hidden="true">{display.symbol}</span> {display.label}
          </span>
        </span>
        <span className="mt-1 block text-label text-ink-muted">
          Service life left{" "}
          <span className="font-mono tabular-nums">
            {life === null ? "—" : `${life}%`}
          </span>
        </span>
        <span className="mt-1 block truncate font-mono text-label text-ink-muted tabular-nums">
          {dueText(component)}
        </span>
      </span>
    </button>
  );
}

/** The API sends life as a 0–1 number or a string decimal; the UI works in %. */
function serviceLife(lifeRemaining: number | string | null): number | null {
  return lifeRemaining === null ? null : Math.round(Number(lifeRemaining) * 100);
}

/** docs/domain.md: a component is due at whichever of miles or date comes first. */
function dueText(component: ComponentHealthResponse): string {
  if (component.group === "untracked") {
    return "No service interval";
  }

  if (component.lastServicedOn === null) {
    return "No service yet";
  }

  const due = [
    component.dueOn === null ? null : formatRecordDate(component.dueOn),
    component.dueAtMileage === null
      ? null
      : `${formatMileage(Number(component.dueAtMileage))} mi`,
  ].filter((part): part is string => part !== null);

  const last = `Last ${formatRecordDate(component.lastServicedOn)}`;

  return due.length === 0 ? last : `${last} · due ${due.join(" or ")}`;
}
