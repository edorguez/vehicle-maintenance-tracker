"use client";

import { useGSAP } from "@gsap/react";
import { useQuery } from "@tanstack/react-query";
import { gsap } from "gsap";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { ComponentDrawer } from "@/features/garage/drawer/component-drawer";
import { takeGarageEntrance } from "@/features/garage/entrance";
import { loadHealth } from "@/features/garage/health-api";
import { AttentionRail } from "@/features/garage/panel/attention-rail";
import { ComponentPanel } from "@/features/garage/panel/component-panel";
import { ModePill } from "@/features/garage/panel/mode-pill";
import { savedChanges, type SavedChange } from "@/features/garage/service-saved";
import { displayForStatus } from "@/features/garage/status";
import { useGarageStore } from "@/features/garage/store";
import type { HealthResponse } from "@/lib/api-client";
import { readToken } from "@/lib/design-tokens";
import { attachSkipOnInput, motionPresets, prefersReducedMotion } from "@/lib/motion";
import { queryKeys } from "@/lib/query-keys";
import { useServiceSavedStore } from "@/lib/service-saved";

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
  const selectedKey = useGarageStore((state) => state.selectedKey);
  const clearSelection = useGarageStore((state) => state.clearSelection);
  // Hover names and the drawer both read health, so neither can disagree with
  // the list. The 3D car colours itself from the same response.
  const hovered = health?.components.find((component) => component.key === hoveredKey) ?? null;
  const selected = health?.components.find((component) => component.key === selectedKey) ?? null;
  const hoveredDisplay = hovered ? displayForStatus(hovered.status) : null;
  const retry = () => {
    void healthQuery.refetch();
  };

  const sceneRef = useRef<HTMLDivElement>(null);
  const scanRef = useRef<HTMLDivElement>(null);
  const [entrance, setEntrance] = useState(false);
  const playedEntrance = useRef(false);

  // DESIGN.md "Service saved": the shared form reports the saved record through
  // one signal. The page turns it into an animation from the pre-save health it
  // was still showing to the refreshed one.
  const saveSignal = useServiceSavedStore((state) => state.signal);
  const clearSave = useServiceSavedStore((state) => state.clear);
  const saveBaseline = useRef<HealthResponse | null>(null);
  const healthRef = useRef<HealthResponse | null>(null);
  const handledSave = useRef(0);
  const [saved, setSaved] = useState<SavedChange[]>([]);

  useEffect(() => {
    healthRef.current = health;
  }, [health]);

  // DESIGN.md: the garage entrance plays once per session, and reduced motion
  // never gets it. useGSAP gives us the layout effect React skips on the server.
  useGSAP(() => {
    if (prefersReducedMotion()) {
      return;
    }

    if (takeGarageEntrance()) {
      setEntrance(true);
    }
  }, []);

  /**
   * The DOM half of the entrance: the scan line sweeps the stage while the
   * panel rows rise and their bars fill. It waits for the first health response
   * because the rows do not exist before it.
   */
  useGSAP(
    () => {
      const scene = sceneRef.current;
      const scanLine = scanRef.current;

      if (!entrance || playedEntrance.current || !scene || !scanLine) {
        return;
      }

      const rows = scene.querySelectorAll("[data-entrance-row]");

      if (rows.length === 0) {
        return;
      }

      playedEntrance.current = true;

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const { rows: rowsPreset, bar, sweep } = motionPresets.garage;
        const timeline = gsap.timeline();

        timeline.from(
          rows,
          {
            opacity: 0,
            y: 8,
            duration: rowsPreset.duration,
            stagger: { amount: rowsPreset.spread },
            ease: motionPresets.ease,
          },
          rowsPreset.delay,
        );

        // Parts mode fills horizontal bars, Fluids mode vertical gauges, so one
        // of the two lists is always empty and GSAP must not be given it.
        const fillBars = (selector: string, axis: "scaleX" | "scaleY", origin: string) => {
          const bars = scene.querySelectorAll(selector);

          if (bars.length === 0) {
            return;
          }

          timeline.from(
            bars,
            {
              [axis]: 0,
              transformOrigin: origin,
              duration: bar.duration,
              ease: motionPresets.ease,
            },
            bar.delay,
          );
        };

        fillBars('[data-entrance-bar="x"]', "scaleX", "left center");
        fillBars('[data-entrance-bar="y"]', "scaleY", "center bottom");

        timeline.fromTo(
          scanLine,
          { yPercent: -50, autoAlpha: 0 },
          { autoAlpha: 1, duration: sweep.travel * 0.3, ease: "none" },
          sweep.delay,
        );
        timeline.to(
          scanLine,
          { yPercent: 50, autoAlpha: 0, duration: sweep.travel * 0.7, ease: "none" },
          sweep.delay + sweep.travel * 0.3,
        );

        let detach = () => {};
        detach = attachSkipOnInput(() => timeline.progress(1));

        timeline.eventCallback("onComplete", detach);

        return detach;
      });
    },
    { dependencies: [entrance, health], scope: sceneRef },
  );

  // A save is signalled synchronously before the health query is invalidated.
  // The subscription captures the health still on screen at that instant, even
  // if the refetch resolves in the same tick and React commits both together.
  useEffect(() => {
    return useServiceSavedStore.subscribe((state, previous) => {
      if (state.signal !== null && state.signal.sequence !== previous.signal?.sequence) {
        saveBaseline.current = healthRef.current;
      }
    });
  }, []);

  // When the refreshed health arrives, diff it against the copy the user was
  // looking at and play the moment for the components on the saved record.
  useEffect(() => {
    if (saveSignal === null || saveSignal.sequence <= handledSave.current) {
      return;
    }

    const baseline = saveBaseline.current;

    if (baseline === null || health === null || health === baseline) {
      return;
    }

    handledSave.current = saveSignal.sequence;
    saveBaseline.current = null;
    setSaved(savedChanges(baseline, health, saveSignal.componentKeys));
    clearSave(saveSignal.sequence);
  }, [saveSignal, health, clearSave]);

  /**
   * The DOM half of "Service saved": the signature scan line replays over the
   * stage while each saved part's row bar eases from its old tone to the new
   * one and refills to the new service life. Reduced motion gets the finished
   * state, which React has already painted.
   */
  useGSAP(
    () => {
      const scene = sceneRef.current;
      const scanLine = scanRef.current;

      if (saved.length === 0 || scene === null) {
        return;
      }

      const { scan, color, bar } = motionPresets.serviceSaved;
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        if (scanLine !== null) {
          const sweep = gsap.timeline({ overwrite: true });

          sweep.fromTo(
            scanLine,
            { yPercent: -50, autoAlpha: 0 },
            { autoAlpha: 1, duration: scan * 0.3, ease: "none" },
          );
          sweep.to(scanLine, {
            yPercent: 50,
            autoAlpha: 0,
            duration: scan * 0.7,
            ease: "none",
          });
        }

        const timeline = gsap.timeline();

        for (const change of saved) {
          const barNode = scene.querySelector(`[data-component-bar="${change.key}"]`);

          if (barNode === null) {
            continue;
          }

          const axis = barNode.getAttribute("data-component-axis") === "height" ? "height" : "width";
          const target = `${change.toLife ?? 0}%`;

          timeline.fromTo(
            barNode,
            { [axis]: `${change.fromLife ?? 0}%`, backgroundColor: readToken(change.fromTone) },
            {
              [axis]: target,
              backgroundColor: readToken(change.toTone),
              duration: bar,
              ease: motionPresets.ease,
              // Release the inline colour so the bar's semantic class owns it
              // again; otherwise a later odometer or interval change would keep
              // the colour this moment painted.
              clearProps: "backgroundColor",
            },
            0,
          );
        }

        timeline.duration(Math.max(timeline.duration(), color));
      });
    },
    { dependencies: [saved], scope: sceneRef },
  );

  return (
    <div ref={sceneRef} className="space-y-4">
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
            <div className="h-full w-full">
              <CarStage
                components={health?.components ?? null}
                entrance={entrance}
                savedChanges={saved}
              />
            </div>

            {/* The signature scan line from DESIGN.md: the diagnostic sweep. */}
            <div
              ref={scanRef}
              aria-hidden="true"
              data-entrance-scan
              className="pointer-events-none absolute inset-0 opacity-0"
              style={{
                background:
                  "linear-gradient(to bottom, transparent 49.9%, var(--color-scan) 50%, transparent 50.1%)",
              }}
            />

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

        <div className="space-y-4">
          <AttentionRail
            attention={health?.attention ?? null}
            pending={healthQuery.isPending}
            problem={problem}
            onRetry={retry}
          />
        </div>
      </div>

      <ComponentPanel
        health={health}
        pending={healthQuery.isPending}
        problem={problem}
        onRetry={retry}
      />

      {/* Fixed overlays sit outside the flow container: a `space-y` wrapper
          would add a bottom margin and lift the bottom sheet off the edge. */}
      {selected ? (
        <ComponentDrawer
          component={selected}
          currentMileage={Number(health?.currentMileage ?? 0)}
          onClose={clearSelection}
        />
      ) : null}
    </div>
  );
}
