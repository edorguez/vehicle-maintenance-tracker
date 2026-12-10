"use client";

import Link from "next/link";
import type { AttentionItemResponse } from "@/lib/api-client";
import type { ComponentKey } from "../catalog";
import { displayForStatus } from "../status";
import { useGarageStore } from "../store";

type AttentionRailProps = {
  attention: AttentionItemResponse[] | null;
  pending: boolean;
  problem: string | null;
};

/**
 * DESIGN.md garage layout: the rail sits beside the car and is ordered by the
 * API (Needs repair, then Overdue, then Due soon). A component opens its drawer;
 * a renewal is paperwork, not a part.
 */
export function AttentionRail({ attention, pending, problem }: AttentionRailProps) {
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
        <p className="mt-2 text-meta text-ink-muted">
          Statuses are unavailable. Try again below.
        </p>
      ) : attention === null ? (
        null
      ) : attention.length === 0 ? (
        <p className="mt-2 text-meta text-ink-muted">Nothing needs attention right now.</p>
      ) : (
        <ul className="mt-3 space-y-1">
          {attention.map((item) =>
            item.kind === "renewal" ? (
              <li key={item.key}>
                <RenewalEntry item={item} />
              </li>
            ) : (
              <li key={item.key}>
                <ComponentEntry item={item} />
              </li>
            ),
          )}
        </ul>
      )}
    </aside>
  );
}

const entryClass =
  "flex w-full items-center gap-2 rounded-control px-2 py-1.5 text-left text-meta text-ink hover:bg-bay";

function ComponentEntry({ item }: { item: AttentionItemResponse }) {
  const select = useGarageStore((state) => state.select);
  const display = displayForStatus(item.status);

  return (
    <button
      type="button"
      onClick={() => select(item.key as ComponentKey)}
      className={entryClass}
    >
      <StatusMark status={item.status} />
      <span className="truncate">{item.label}</span>
      <span className="sr-only">{display.label}</span>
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
