"use client";

import type { RenewalResponse } from "@/lib/api-client";
import { formatRecordDate, formatUsd } from "@/lib/format";
import { displayForStatus } from "@/features/garage/status";

type RenewalListProps = {
  renewals: RenewalResponse[] | null;
  pending: boolean;
  problem: string | null;
  onRetry: () => void;
  onEdit: (renewal: RenewalResponse) => void;
  onDelete: (renewal: RenewalResponse) => void;
};

/**
 * SPEC.md /paperwork: renewals with their status, add, edit and delete. The
 * status comes from the API, which calculates it on read, so a reload is the
 * only thing that can age it.
 */
export function RenewalList({
  renewals,
  pending,
  problem,
  onRetry,
  onEdit,
  onDelete,
}: RenewalListProps) {
  if (pending) {
    return (
      <p role="status" className="mt-2 text-meta text-ink-muted">
        Loading paperwork…
      </p>
    );
  }

  if (problem !== null) {
    return (
      <div className="mt-2">
        <p
          role="alert"
          className="rounded-control border border-alert/60 bg-alert/10 px-3 py-2 text-meta text-alert"
        >
          {problem}
        </p>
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

  if (renewals === null) {
    return null;
  }

  if (renewals.length === 0) {
    return (
      <p className="mt-2 text-meta text-ink-muted">
        No paperwork yet. Add your insurance, registration, inspection or warranty
        expiry date to see it here and in Needs attention.
      </p>
    );
  }

  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full border-collapse text-left text-meta">
        <caption className="sr-only">
          Renewals, soonest expiry first, with the status calculated today.
        </caption>
        <thead>
          <tr className="text-label uppercase tracking-wide text-ink-muted">
            <th scope="col" className="border-b border-line px-2 py-2 font-normal">
              Type
            </th>
            <th scope="col" className="border-b border-line px-2 py-2 font-normal">
              Provider
            </th>
            <th scope="col" className="border-b border-line px-2 py-2 font-normal">
              Expires
            </th>
            <th scope="col" className="border-b border-line px-2 py-2 font-normal">
              Status
            </th>
            <th scope="col" className="border-b border-line px-2 py-2 font-normal">
              Cost
            </th>
            <th scope="col" className="border-b border-line px-2 py-2 font-normal">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {renewals.map((renewal) => {
            const status = displayForStatus(renewal.status);

            return (
              <tr key={renewal.id} className="align-top">
                <th scope="row" className="border-b border-line/60 px-2 py-2 font-normal text-ink">
                  {renewal.type}
                </th>
                <td className="border-b border-line/60 px-2 py-2 text-ink-muted">
                  {renewal.provider ?? "—"}
                </td>
                <td className="border-b border-line/60 px-2 py-2 font-mono tabular-nums text-ink">
                  {formatRecordDate(renewal.expiresOn)}
                </td>
                <td className="border-b border-line/60 px-2 py-2">
                  <span className={status.textClass}>
                    <span aria-hidden="true">{status.symbol}</span>{" "}
                    <span>{status.label}</span>
                  </span>
                </td>
                <td className="border-b border-line/60 px-2 py-2 font-mono tabular-nums text-ink">
                  {renewal.cost === null ? "—" : formatUsd(renewal.cost)}
                </td>
                <td className="border-b border-line/60 px-2 py-2">
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => onEdit(renewal)}
                      aria-label={`Edit ${renewal.type} renewal`}
                      className="rounded-control border border-line px-2 py-1 text-label text-ink"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(renewal)}
                      aria-label={`Delete ${renewal.type} renewal`}
                      className="rounded-control border border-line px-2 py-1 text-label text-ink"
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
