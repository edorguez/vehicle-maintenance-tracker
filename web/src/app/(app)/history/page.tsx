"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { FadeRise } from "@/components/shell/fade-rise";
import { deleteRecord, loadRecords } from "@/features/history/api";
import { DeleteRecordDialog } from "@/features/history/delete-record-dialog";
import { HistoryFilterBar } from "@/features/history/history-filters";
import {
  PAGE_SIZE,
  emptyFilters,
  hasActiveFilters,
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

  // The row that opened the dialog is gone after a delete, so focus moves to the
  // page heading instead of falling back to the top of the document.
  const headingRef = useRef<HTMLHeadingElement>(null);
  const dialogTriggerRef = useRef<HTMLElement | null>(null);
  const [deleteCount, setDeleteCount] = useState(0);
  // Stays mounted for the life of the screen: the result must be announced even
  // when the delete empties the list and the timeline swaps to its empty state.
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    if (deleteCount === 0) {
      return;
    }

    headingRef.current?.focus();
  }, [deleteCount]);

  function applyFilters(next: HistoryFilters) {
    const query = historyQueryString(next);

    router.replace(query === "" ? "/history" : `/history?${query}`);
  }

  /** Remembers the control opening a dialog so closing it can restore focus. */
  function rememberDialogTrigger() {
    dialogTriggerRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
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
    setAnnouncement("Record deleted.");
    setDeleteCount((current) => current + 1);
    // A delete can raise nothing but reopen issues and change totals, so every
    // derived view refreshes through the same keys a save uses.
    RECORD_MUTATION_KEYS.forEach((key) => {
      void queryClient.invalidateQueries({ queryKey: key });
    });
  }

  const page = recordsQuery.data ? Number(recordsQuery.data.page) : 1;
  const total = recordsQuery.data ? Number(recordsQuery.data.total) : 0;
  const pageSize = recordsQuery.data ? Number(recordsQuery.data.pageSize) : PAGE_SIZE;
  const lastPage = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="mx-auto max-w-4xl">
      <h1 ref={headingRef} tabIndex={-1} className="font-display text-heading">
        History
      </h1>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
      <p className="mt-1 text-meta text-ink-muted">
        Every service record, newest first. Filters stay in the address bar.
      </p>

      <div className="mt-4">
        <HistoryFilterBar
          filters={filters}
          onChange={changeFilter}
          onClear={() => applyFilters({ ...emptyFilters })}
        />
      </div>

      <FadeRise resetKey={search} className="mt-4">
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
            hasFilters={hasActiveFilters(filters)}
            page={page}
            lastPage={lastPage}
            onRetry={() => {
              void recordsQuery.refetch();
            }}
            onFirstPage={() => applyFilters({ ...filters, page: 1 })}
            onEdit={(record) => {
              rememberDialogTrigger();
              setEditing(record);
              setFormOpen(true);
            }}
            onDelete={(record) => {
              rememberDialogTrigger();
              setDeleteProblem(null);
              setDeleteTarget(record);
            }}
          />
        )}
      </FadeRise>

      {recordsQuery.data && page <= lastPage ? (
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
            Page {page} of {lastPage}
          </span>
          <button
            type="button"
            aria-label="Next page"
            disabled={page >= lastPage}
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
        triggerRef={dialogTriggerRef}
      />

      {deleteTarget !== null ? (
        <DeleteRecordDialog
          title={deleteTarget.title}
          pending={deleting}
          problem={deleteProblem}
          triggerRef={dialogTriggerRef}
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
