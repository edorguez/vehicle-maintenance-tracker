"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState, type RefObject } from "react";
import type { RenewalResponse } from "@/lib/api-client";
import { formatRecordDate } from "@/lib/format";
import { queryKeys, RENEWAL_MUTATION_KEYS } from "@/lib/query-keys";
import { deleteRenewalRecord, loadRenewals } from "@/features/paperwork/api";
import { DeleteRenewalDialog } from "@/features/paperwork/delete-renewal-dialog";
import { RenewalForm } from "@/features/paperwork/renewal-form";
import { RenewalList } from "@/features/paperwork/renewal-list";

/**
 * US-11 / SPEC.md /paperwork: the renewals list with its status, add, edit and
 * delete. Logging an Inspection service record does not renew an Inspection
 * renewal, so this screen is the only place paperwork changes.
 */
export default function PaperworkPage() {
  const queryClient = useQueryClient();
  const renewalsQuery = useQuery({ queryKey: queryKeys.renewals, queryFn: loadRenewals });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<RenewalResponse | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RenewalResponse | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteProblem, setDeleteProblem] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const formTriggerRef = useRef<HTMLElement | null>(null);
  const deleteTriggerRef = useRef<HTMLElement | null>(null);

  /** Remembers the control opening a dialog so closing it can restore focus. */
  function rememberTrigger(target: RefObject<HTMLElement | null>, trigger: HTMLElement) {
    target.current = trigger;
  }

  async function confirmDelete() {
    if (deleteTarget === null) {
      return;
    }

    setDeleting(true);
    setDeleteProblem(null);

    const outcome = await deleteRenewalRecord(deleteTarget.id);

    setDeleting(false);

    if (!outcome.ok) {
      setDeleteProblem(outcome.problem.message);
      return;
    }

    setDeleteTarget(null);
    // Two deletions of one type would otherwise produce the same live-region
    // text twice, and a screen reader would stay silent the second time.
    setAnnouncement(
      `Deleted the ${deleteTarget.type.toLowerCase()} renewal${
        deleteTarget.provider === null ? "" : ` from ${deleteTarget.provider}`
      }, expiring ${formatRecordDate(deleteTarget.expiresOn)}.`,
    );
    // The renewal leaves Needs attention with the row, so health is refreshed too.
    RENEWAL_MUTATION_KEYS.forEach((key) => {
      void queryClient.invalidateQueries({ queryKey: key });
    });
  }

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <header>
          <h1 className="font-display text-heading">Paperwork</h1>
          <p className="mt-1 text-meta text-ink-muted">
            Insurance, registration, inspection and warranty expiry dates. A service
            record never renews one of these on its own.
          </p>
        </header>

        <button
          type="button"
          onClick={(event) => {
            rememberTrigger(formTriggerRef, event.currentTarget);
            setEditing(null);
            setFormOpen(true);
          }}
          className="rounded-control bg-scan px-3 py-1.5 text-meta font-semibold text-bay"
        >
          Add paperwork
        </button>
      </div>

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      <section
        aria-labelledby="renewals-heading"
        className="mt-4 rounded-panel border border-line bg-panel p-4"
      >
        <h2 id="renewals-heading" className="font-display text-title">
          Renewals
        </h2>

        <RenewalList
          renewals={renewalsQuery.data ?? null}
          pending={renewalsQuery.isPending}
          problem={renewalsQuery.isError ? renewalsQuery.error.message : null}
          onRetry={() => {
            void renewalsQuery.refetch();
          }}
          onEdit={(renewal, trigger) => {
            rememberTrigger(formTriggerRef, trigger);
            setEditing(renewal);
            setFormOpen(true);
          }}
          onDelete={(renewal, trigger) => {
            rememberTrigger(deleteTriggerRef, trigger);
            setDeleteProblem(null);
            setDeleteTarget(renewal);
          }}
        />
      </section>

      <RenewalForm
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) {
            setEditing(null);
          }
        }}
        renewal={editing ?? undefined}
        triggerRef={formTriggerRef}
      />

      {deleteTarget !== null ? (
        <DeleteRenewalDialog
          type={deleteTarget.type}
          pending={deleting}
          problem={deleteProblem}
          triggerRef={deleteTriggerRef}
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
