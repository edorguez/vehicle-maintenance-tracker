"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { deleteRecord, loadRecords } from "@/features/history/api";
import { DeleteRecordDialog } from "@/features/history/delete-record-dialog";
import { HistoryFilterBar } from "@/features/history/history-filters";
import {
  PAGE_SIZE,
  historyQueryString,
  parseHistoryFilters,
  type HistoryFilters,
} from "@/features/history/filters";
import { LogServiceForm } from "@/features/history/log-service-form";
import { RecordTimeline } from "@/features/history/record-timeline";
import { RECORD_MUTATION_KEYS, queryKeys } from "@/lib/query-keys";
import type { ServiceRecordResponse } from "@/lib/api-client";

/**
 * US-5 / SPEC.md: the timeline, its filters, edit and delete. The URL is the
 * filter state, so a reload or a shared link restores the same view.
 */
export default function HistoryPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const queryClient = useQueryClient();

  const { filters, error } = useMemo(
    () => parseHistoryFilters(new URLSearchParams(search)),
    [search],
  );

  // The filter set is part of the key, and invalidation matches the
  // "service-records" prefix, so a save or delete refreshes every view.
  const recordsQuery = useQuery({
    queryKey: [...queryKeys.records, filters],
    queryFn: () => loadRecords(filters),
    enabled: error === null,
  });

  const [editing, setEditing] = useState<ServiceRecordResponse | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ServiceRecordResponse | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteProblem, setDeleteProblem] = useState<string | null>(null);

  function applyFilters(next: HistoryFilters) {
    const query = historyQueryString(next);

    router.replace(query === "" ? "/history" : `/history?${query}`);
  }

  // A new filter starts at page 1; the old page number would point at rows that
  // the filter may have removed.
  function changeFilter(next: Partial<Omit<HistoryFilters, "page">>) {
    applyFilters({ ...filters, ...next, page: 1 });
  }

  async function confirmDelete() {
    if (deleteTarget === null) {
      return;
    }

    setDeleting(true);
    setDeleteProblem(null);

    const outcome = await deleteRecord(deleteTarget.id);

    setDeleting(false);

    if (!outcome.ok) {
      setDeleteProblem(outcome.problem.message);
      return;
    }

    setDeleteTarget(null);
    // A delete can raise nothing but reopen issues and change totals, so every
    // derived view refreshes through the same keys a save uses.
    RECORD_MUTATION_KEYS.forEach((key) => {
      void queryClient.invalidateQueries({ queryKey: key });
    });
  }

  const page = recordsQuery.data ? Number(recordsQuery.data.page) : 1;
  const total = recordsQuery.data ? Number(recordsQuery.data.total) : 0;

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="font-display text-heading">History</h1>
      <p className="mt-1 text-meta text-ink-muted">
        Every service record, newest first. Filters stay in the address bar.
      </p>

      <div className="mt-4">
        <HistoryFilterBar
          filters={filters}
          onChange={changeFilter}
          onClear={() =>
            applyFilters({ component: "", category: "", from: "", to: "", page: 1 })
          }
        />
      </div>

      <div className="mt-4">
        {error !== null ? (
          <p
            role="alert"
            className="rounded-panel border border-alert/60 bg-alert/10 p-4 text-body text-alert"
          >
            {error}
          </p>
        ) : (
          <RecordTimeline
            records={recordsQuery.data}
            pending={recordsQuery.isPending}
            problem={
              recordsQuery.isError ? (recordsQuery.error as Error).message : null
            }
            onRetry={() => {
              void recordsQuery.refetch();
            }}
            onEdit={(record) => {
              setEditing(record);
              setFormOpen(true);
            }}
            onDelete={(record) => {
              setDeleteProblem(null);
              setDeleteTarget(record);
            }}
          />
        )}
      </div>

      {recordsQuery.data ? (
        <nav aria-label="History pages" className="mt-4 flex items-center gap-3">
          <button
            type="button"
            aria-label="Previous page"
            disabled={page <= 1}
            onClick={() => applyFilters({ ...filters, page: page - 1 })}
            className="rounded-control border border-line px-3 py-1.5 text-meta disabled:opacity-50"
          >
            Previous
          </button>
          <span className="font-mono text-meta text-ink-muted tabular-nums">
            Page {page} of {Math.max(1, Math.ceil(total / PAGE_SIZE))}
          </span>
          <button
            type="button"
            aria-label="Next page"
            disabled={page * PAGE_SIZE >= total}
            onClick={() => applyFilters({ ...filters, page: page + 1 })}
            className="rounded-control border border-line px-3 py-1.5 text-meta disabled:opacity-50"
          >
            Next
          </button>
        </nav>
      ) : null}

      <LogServiceForm
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) {
            setEditing(null);
          }
        }}
        record={editing ?? undefined}
      />

      {deleteTarget !== null ? (
        <DeleteRecordDialog
          title={deleteTarget.title}
          pending={deleting}
          problem={deleteProblem}
          onOpenChange={(open) => {
            if (!open) {
              setDeleteTarget(null);
              setDeleteProblem(null);
            }
          }}
          onConfirm={() => {
            void confirmDelete();
          }}
        />
      ) : null}
    </div>
  );
}
