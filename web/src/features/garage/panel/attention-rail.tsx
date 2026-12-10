"use client";

import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { Flip } from "gsap/Flip";
import Link from "next/link";
import { useRef } from "react";
import type { AttentionItemResponse } from "@/lib/api-client";
import { motionPresets } from "@/lib/motion";
import { isComponentKey, type ComponentKey } from "../catalog";
import { displayForStatus } from "../status";
import { useGarageStore } from "../store";

gsap.registerPlugin(Flip);

type AttentionRailProps = {
  attention: AttentionItemResponse[] | null;
  pending: boolean;
  problem: string | null;
  onRetry: () => void;
};

/**
 * DESIGN.md garage layout: the rail sits beside the car and is ordered by the
 * API (Needs repair, then Overdue, then Due soon). A component opens its drawer;
 * a renewal is paperwork, not a part.
 */
export function AttentionRail({
  attention,
  pending,
  problem,
  onRetry,
}: AttentionRailProps) {
  const listRef = useRef<HTMLUListElement>(null);
  const layout = useRef<Flip.FlipState | null>(null);

  // DESIGN.md "Route change, list changes": Flip reorders the rail (≤ 0.3 s)
  // when a save or a report moves an entry. The previous layout is remembered
  // after each render, then compared on the next change. Reduced motion, or a
  // layout that is not measured yet, just re-renders the new order.
  useGSAP(
    () => {
      const list = listRef.current;

      if (list === null) {
        return;
      }

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        if (list.offsetWidth > 0 && layout.current !== null) {
          Flip.from(layout.current, {
            duration: motionPresets.interaction.route,
            ease: motionPresets.ease,
            absolute: true,
          });
        }

        layout.current = Flip.getState(list.children);
      });

      return () => {
        layout.current = null;
      };
    },
    { dependencies: [attention], scope: listRef },
  );

  return (
    <aside
      aria-labelledby="attention-heading"
      className="rounded-panel border border-line bg-panel p-4"
    >
      <h2 id="attention-heading" className="font-display text-title">
        Needs attention
      </h2>

      {pending ? (
        <p className="mt-2 text-meta text-ink-muted">Checking for attention…</p>
      ) : problem !== null ? (
        <div className="mt-2">
          <p className="text-meta text-ink-muted">Statuses are unavailable.</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-2 rounded-control border border-line px-3 py-1.5 text-meta text-ink"
          >
            Try again
          </button>
        </div>
      ) : attention === null ? (
        null
      ) : attention.length === 0 ? (
        <p className="mt-2 text-meta text-ink-muted">Nothing needs attention right now.</p>
      ) : (
        <ul ref={listRef} className="mt-3 space-y-1">
          {attention.map((item) => {
            if (item.kind === "renewal") {
              return (
                <li key={item.key}>
                  <RenewalEntry item={item} />
                </li>
              );
            }

            // A key the client catalog does not know would make the 3D layer
            // throw, so it is skipped here rather than stored as the selection.
            if (!isComponentKey(item.key)) {
              return null;
            }

            return (
              <li key={item.key}>
                <ComponentEntry item={item} componentKey={item.key} />
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}

const entryClass =
  "flex w-full items-center gap-2 rounded-control px-2 py-1.5 text-left text-meta text-ink hover:bg-bay";

function ComponentEntry({
  item,
  componentKey,
}: {
  item: AttentionItemResponse;
  componentKey: ComponentKey;
}) {
  const select = useGarageStore((state) => state.select);

  return (
    <button
      type="button"
      onClick={(event) => select(componentKey, event.currentTarget)}
      className={entryClass}
    >
      <StatusMark status={item.status} />
      <span className="truncate">{item.label}</span>
      <span className="sr-only">{displayForStatus(item.status).label}</span>
    </button>
  );
}

function RenewalEntry({ item }: { item: AttentionItemResponse }) {
  return (
    <Link href="/paperwork" className={entryClass}>
      <StatusMark status={item.status} />
      <span className="truncate">{item.label}</span>
      <span className="sr-only">{displayForStatus(item.status).label}</span>
      <span aria-hidden="true" className="ml-auto text-label text-ink-muted">
        Paperwork
      </span>
    </Link>
  );
}

/** The status symbol is the sighted cue; the label is announced, never colour alone. */
function StatusMark({ status }: { status: string | null }) {
  const display = displayForStatus(status);

  return (
    <span aria-hidden="true" className={`shrink-0 ${display.textClass}`}>
      {display.symbol}
    </span>
  );
}
