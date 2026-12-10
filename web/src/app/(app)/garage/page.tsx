"use client";

import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { loadHealth } from "@/features/garage/health-api";
import { AttentionRail } from "@/features/garage/panel/attention-rail";
import { ComponentPanel } from "@/features/garage/panel/component-panel";
import { ModePill } from "@/features/garage/panel/mode-pill";
import { displayForStatus } from "@/features/garage/status";
import { useGarageStore } from "@/features/garage/store";
import { queryKeys } from "@/lib/query-keys";

const CarStage = dynamic(() => import("@/features/garage/three/car-stage"), {
  ssr: false,
  loading: () => (
    <p role="status" className="p-6 text-meta text-ink-muted">
      Loading the 3D car…
    </p>
  ),
});

/**
 * SPEC.md /garage: the 3D stage, the Parts/Fluids pill, the "Needs attention"
 * rail and the component panel. The panel and the rail read one health query,
 * so a status change refreshes both in the same tick.
 */
export default function GaragePage() {
  const healthQuery = useQuery({ queryKey: queryKeys.health, queryFn: loadHealth });
  const health = healthQuery.data ?? null;
  const problem = healthQuery.isError ? healthQuery.error.message : null;

  const hoveredKey = useGarageStore((state) => state.hoveredKey);
  const hover = useGarageStore((state) => state.hover);
  // Hover names come from health so the label never disagrees with the list;
  // the car still colours itself from its fixture until Task 19.
  const hovered = health?.components.find((component) => component.key === hoveredKey) ?? null;
  const hoveredDisplay = hovered ? displayForStatus(hovered.status) : null;
  const retry = () => {
    void healthQuery.refetch();
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="garage-heading" className="min-w-0">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 id="garage-heading" className="font-display text-heading">
                Garage
              </h1>
              <p className="mt-1 text-meta text-ink-muted">
                Select a component on the car or in the list to inspect it.
              </p>
            </div>
            <ModePill />
          </div>

          <div
            className="relative mt-4 h-[45vh] min-h-[360px] overflow-hidden rounded-panel border border-line bg-panel lg:h-[60vh]"
            onPointerLeave={() => hover(null)}
          >
            <div aria-hidden="true" className="h-full w-full">
              <CarStage />
            </div>
            <p className="sr-only">
              3D car view. The component list has the same information and works
              with a keyboard.
            </p>

            {hovered && hoveredDisplay ? (
              <p className="pointer-events-none absolute left-4 top-4 rounded-control border border-line bg-bay/90 px-3 py-2 text-meta">
                <span className="font-semibold">{hovered.name}</span>{" "}
                <span className={hoveredDisplay.textClass}>
                  <span aria-hidden="true">{hoveredDisplay.symbol}</span>{" "}
                  {hoveredDisplay.label}
                </span>
              </p>
            ) : null}
          </div>
        </section>

        <AttentionRail
          attention={health?.attention ?? null}
          pending={healthQuery.isPending}
          problem={problem}
          onRetry={retry}
        />
      </div>

      <ComponentPanel
        health={health}
        pending={healthQuery.isPending}
        problem={problem}
        onRetry={retry}
      />
    </div>
  );
}
