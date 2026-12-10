"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useRef } from "react";
import type { ComponentHealthResponse } from "@/lib/api-client";
import { formatMileage, formatRecordDate, formatUsd } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { loadComponentHistory } from "../history";
import { displayForStatus } from "../status";

type ComponentDrawerProps = {
  component: ComponentHealthResponse;
  onClose: () => void;
};

/**
 * Task 19's selection surface: selecting a component on the car, in the panel or
 * in the attention rail opens these live details and the component's history.
 * Task 20 adds the actions (log service, report a problem, interval link) on top.
 */
export function ComponentDrawer({ component, onClose }: ComponentDrawerProps) {
  const display = displayForStatus(component.status);
  const untracked = component.group === "untracked";
  const sectionRef = useRef<HTMLElement>(null);

  // The drawer is rendered before the panel in DOM order, so focus it on open:
  // a keyboard or screen-reader user hears the named region and can tab through
  // it instead of silently missing that details appeared.
  useEffect(() => {
    sectionRef.current?.focus();
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      // Radix dialogs dismiss on Escape and preventDefault; this drawer must
      // not close behind an open Log service dialog.
      if (event.defaultPrevented || event.key !== "Escape") {
        return;
      }

      onClose();
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <section
      ref={sectionRef}
      tabIndex={-1}
      aria-labelledby="component-drawer-heading"
      className="rounded-panel border border-scan/60 bg-panel p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="component-drawer-heading" className="truncate font-display text-title">
            {component.name}
          </h2>
          <p className={`mt-1 text-meta ${display.textClass}`}>
            <span aria-hidden="true">{display.symbol}</span> {display.label}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close component details"
          className="shrink-0 rounded-control border border-line px-2 py-1 text-meta text-ink"
        >
          Close
        </button>
      </div>

      {untracked ? (
        <>
          <p className="mt-3 text-meta text-ink-muted">No service interval</p>
          <p className="mt-1 text-meta text-ink-muted">
            Untracked components can still be tagged on service records.
          </p>
        </>
      ) : (
        <>
          <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-meta">
            <dt className="text-ink-muted">Last serviced</dt>
            <dd className="font-mono tabular-nums">{lastServiced(component)}</dd>

            <dt className="text-ink-muted">Due</dt>
            <dd className="font-mono tabular-nums">{duePoint(component)}</dd>

            <dt className="text-ink-muted">Interval</dt>
            <dd className="font-mono tabular-nums">{intervalText(component)}</dd>

            <dt className="text-ink-muted">Spent on jobs including this</dt>
            <dd className="font-mono tabular-nums">{formatUsd(component.totalSpent)}</dd>
          </dl>
          {/* docs/domain.md and SPEC.md owner decision 3: intervals are generic. */}
          <p className="mt-2 text-label text-ink-muted">
            Generic estimate. Check your owner&apos;s manual.
          </p>
        </>
      )}

      <section aria-labelledby="component-history-heading" className="mt-4">
        <div className="flex items-baseline justify-between gap-3">
          <h3 id="component-history-heading" className="font-display text-title">
            History
          </h3>
          <Link
            href={`/history?component=${component.key}`}
            className="text-meta text-scan underline-offset-4 hover:underline"
          >
            View all in history
          </Link>
        </div>

        <ComponentHistory componentKey={component.key} />
      </section>
    </section>
  );
}

/** Every list has loading, empty and error states (SPEC.md). */
function ComponentHistory({ componentKey }: { componentKey: string }) {
  const historyQuery = useQuery({
    queryKey: [...queryKeys.componentHistory, componentKey],
    queryFn: () => loadComponentHistory(componentKey),
  });

  if (historyQuery.isPending) {
    return (
      <p role="status" className="mt-2 text-meta text-ink-muted">
        Loading history…
      </p>
    );
  }

  if (historyQuery.isError) {
    return (
      <div role="alert" className="mt-2 rounded-control border border-alert/60 bg-alert/10 p-3">
        <p className="text-meta text-alert">{historyQuery.error.message}</p>
        <button
          type="button"
          onClick={() => {
            void historyQuery.refetch();
          }}
          className="mt-2 rounded-control border border-line px-3 py-1.5 text-meta text-ink"
        >
          Try again
        </button>
      </div>
    );
  }

  const history = historyQuery.data;
  const records = history?.items ?? [];
  const total = history?.total ?? records.length;

  if (records.length === 0) {
    return (
      <p className="mt-2 text-meta text-ink-muted">
        No history yet. Log your first service.
      </p>
    );
  }

  // The list is capped at COMPONENT_HISTORY_LIMIT, so say how many are shown
  // when the component has more records than the drawer fetched.
  const summary =
    total > records.length
      ? `The ${records.length} most recent of ${total} records, newest first.`
      : `${total === 1 ? "1 record" : `${total} records`}, newest first.`;

  return (
    <>
      <p className="mt-2 text-meta text-ink-muted">{summary}</p>
      <ol className="mt-2 space-y-1">
        {records.map((record) => (
          <li key={record.id} className="rounded-control border border-line bg-bay p-2">
            <div className="flex items-baseline justify-between gap-2">
              <p className="min-w-0 truncate text-meta">{record.title}</p>
              <span className="shrink-0 font-mono text-meta tabular-nums">
                {formatUsd(record.cost)}
              </span>
            </div>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 font-mono text-label text-ink-muted tabular-nums">
              <span>{formatRecordDate(record.performedOn)}</span>
              <span aria-hidden="true">·</span>
              <span>{formatMileage(Number(record.mileage))} mi</span>
              {record.shop ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{record.shop}</span>
                </>
              ) : null}
            </p>
          </li>
        ))}
      </ol>
    </>
  );
}

function lastServiced(component: ComponentHealthResponse): string {
  if (component.lastServicedOn === null) {
    return "No service yet";
  }

  const mileage =
    component.lastServicedMileage === null
      ? null
      : `${formatMileage(Number(component.lastServicedMileage))} mi`;

  return mileage === null
    ? formatRecordDate(component.lastServicedOn)
    : `${formatRecordDate(component.lastServicedOn)} · ${mileage}`;
}

function duePoint(component: ComponentHealthResponse): string {
  const due = [
    component.dueOn === null ? null : formatRecordDate(component.dueOn),
    component.dueAtMileage === null
      ? null
      : `${formatMileage(Number(component.dueAtMileage))} mi`,
  ].filter((part): part is string => part !== null);

  return due.length === 0 ? "—" : due.join(" or ");
}

function intervalText(component: ComponentHealthResponse): string {
  const miles =
    component.intervalMiles === null
      ? null
      : `${formatMileage(Number(component.intervalMiles))} mi`;
  const months =
    component.intervalMonths === null ? null : `${Number(component.intervalMonths)} months`;

  return [miles, months].filter((part): part is string => part !== null).join(" / ") || "—";
}
