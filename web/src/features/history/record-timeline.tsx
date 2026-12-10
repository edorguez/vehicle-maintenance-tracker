"use client";

import { findComponent } from "@/features/garage/catalog";
import type { ServiceRecordResponse } from "@/lib/api-client";
import { formatMileage, formatRecordDate, formatUsd } from "@/lib/format";
import type { RecordPage } from "./api";

type RecordTimelineProps = {
  records: RecordPage | undefined;
  pending: boolean;
  problem: string | null;
  /** True when the URL narrows the list, which changes what "empty" means. */
  hasFilters: boolean;
  page: number;
  lastPage: number;
  onRetry: () => void;
  onFirstPage: () => void;
  onEdit: (record: ServiceRecordResponse, trigger: HTMLElement) => void;
  onDelete: (record: ServiceRecordResponse, trigger: HTMLElement) => void;
};

/** Every list has loading, empty and error states (SPEC.md). */
export function RecordTimeline({
  records,
  pending,
  problem,
  hasFilters,
  page,
  lastPage,
  onRetry,
  onFirstPage,
  onEdit,
  onDelete,
}: RecordTimelineProps) {
  if (pending) {
    return (
      <p role="status" className="text-meta text-ink-muted">
        Loading history…
      </p>
    );
  }

  if (problem !== null) {
    return (
      <div role="alert" className="rounded-panel border border-alert/60 bg-alert/10 p-4">
        <p className="text-body text-alert">{problem}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 rounded-control border border-line px-3 py-1.5 text-meta text-ink"
        >
          Try again
        </button>
      </div>
    );
  }

  const items = records?.items ?? [];
  const total = Number(records?.total ?? 0);

  if (items.length === 0) {
    // "Empty" has three different meanings and each one needs its own copy.
    if (page > lastPage) {
      return (
        <div className="rounded-panel border border-line bg-panel p-6">
          <p className="text-title">That page is empty.</p>
          <p className="mt-1 text-meta text-ink-muted">
            The history ends on page {lastPage}.
          </p>
          <button
            type="button"
            onClick={onFirstPage}
            className="mt-3 rounded-control border border-line px-3 py-1.5 text-meta text-ink"
          >
            Back to page 1
          </button>
        </div>
      );
    }

    if (hasFilters) {
      return (
        <div className="rounded-panel border border-line bg-panel p-6">
          <p className="text-title">No records match these filters.</p>
          <p className="mt-1 text-meta text-ink-muted">
            Change the filters above, or clear them to see the whole history.
          </p>
        </div>
      );
    }

    return (
      <div className="rounded-panel border border-line bg-panel p-6">
        <p className="text-title">No service records yet.</p>
        <p className="mt-1 text-meta text-ink-muted">
          Log your first service to start the timeline.
        </p>
      </div>
    );
  }

  return (
    <section aria-label="Service records">
      <p aria-live="polite" className="text-meta text-ink-muted">
        {total} {total === 1 ? "record" : "records"}, newest first.
      </p>

      <ol className="mt-3 space-y-2">
        {items.map((record) => (
          <li key={record.id} className="rounded-panel border border-line bg-panel p-4">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 className="font-display text-title">{record.title}</h2>
              <span className="text-meta text-ink-muted">{record.category}</span>
              <span className="ml-auto font-mono text-title tabular-nums">
                {formatUsd(record.cost)}
              </span>
            </div>

            <p className="mt-1 flex flex-wrap items-center gap-x-2 font-mono text-meta text-ink-muted tabular-nums">
              <span>{formatRecordDate(record.performedOn)}</span>
              <span aria-hidden="true">·</span>
              <span>{formatMileage(Number(record.mileage))} mi</span>
              {record.shop ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{record.shop}</span>
                </>
              ) : null}
            </p>

            {record.notes ? (
              <p className="mt-2 text-meta text-ink-muted">{record.notes}</p>
            ) : null}

            <div className="mt-2 flex flex-wrap items-center gap-2">
              <p className="flex flex-wrap gap-x-2 text-meta text-ink-muted">
                {record.componentKeys.length === 0 ? (
                  <span>No components tagged</span>
                ) : (
                  record.componentKeys.map((key) => (
                    <span key={key} className="rounded-control border border-line px-2 py-0.5">
                      {componentName(key)}
                    </span>
                  ))
                )}
              </p>

              <div className="ml-auto flex items-center gap-2">
                <button
                  type="button"
                  aria-label={`Edit ${record.title}`}
                  onClick={(event) => onEdit(record, event.currentTarget)}
                  className="rounded-control border border-line px-3 py-1 text-meta text-ink"
                >
                  Edit
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${record.title}`}
                  onClick={(event) => onDelete(record, event.currentTarget)}
                  className="rounded-control border border-line px-3 py-1 text-meta text-ink"
                >
                  Delete
                </button>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** The catalog is authoritative for names; an unknown key still shows something. */
function componentName(key: string): string {
  try {
    return findComponent(key as never).name;
  } catch {
    return key;
  }
}
