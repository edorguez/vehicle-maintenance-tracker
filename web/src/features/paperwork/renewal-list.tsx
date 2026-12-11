"use client";

import type { RenewalResponse } from "@/lib/api-client";
import { formatRecordDate, formatUsd } from "@/lib/format";
import { displayForStatus } from "@/features/garage/status";

type RenewalListProps = {
  renewals: RenewalResponse[] | null;
  pending: boolean;
  problem: string | null;
  onRetry: () => void;
  onEdit: (renewal: RenewalResponse, trigger: HTMLElement) => void;
  onDelete: (renewal: RenewalResponse, trigger: HTMLElement) => void;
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

  const mobileCell =
    "max-sm:flex max-sm:items-baseline max-sm:justify-between max-sm:gap-3 max-sm:border-0 max-sm:p-0 max-sm:py-1 max-sm:before:content-[attr(data-label)] max-sm:before:text-label max-sm:before:uppercase max-sm:before:tracking-wide max-sm:before:text-ink-muted";
  const cellClass = `border-b border-line/60 px-2 py-2 ${mobileCell}`;

  return (
    <div className="relative mt-3 overflow-x-auto max-sm:overflow-visible">
      <table role="table" className="w-full border-collapse text-left text-meta max-sm:block">
        <caption className="sr-only">
          Renewals, soonest expiry first, with the status calculated today.
        </caption>
        {/* The explicit roles keep the table structure when the narrow layout
            sets display:block/flex; without them Chrome and Firefox drop the
            implicit table roles and the header/cell associations. */}
        <thead role="rowgroup" className="max-sm:sr-only">
          <tr role="row" className="text-label uppercase tracking-wide text-ink-muted">
            <th
              role="columnheader"
              scope="col"
              className="border-b border-line px-2 py-2 font-normal"
            >
              Type
            </th>
            <th
              role="columnheader"
              scope="col"
              className="border-b border-line px-2 py-2 font-normal"
            >
              Provider
            </th>
            <th
              role="columnheader"
              scope="col"
              className="border-b border-line px-2 py-2 font-normal"
            >
              Expires
            </th>
            <th
              role="columnheader"
              scope="col"
              className="border-b border-line px-2 py-2 font-normal"
            >
              Status
            </th>
            <th
              role="columnheader"
              scope="col"
              className="border-b border-line px-2 py-2 font-normal"
            >
              Cost
            </th>
            <th
              role="columnheader"
              scope="col"
              className="border-b border-line px-2 py-2 font-normal"
            >
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup" className="max-sm:block max-sm:space-y-3">
          {renewals.map((renewal) => {
            const status = displayForStatus(renewal.status);

            return (
              <tr
                key={renewal.id}
                role="row"
                className="align-top max-sm:block max-sm:rounded-control max-sm:border max-sm:border-line max-sm:p-3"
              >
                <th
                  role="rowheader"
                  scope="row"
                  className="border-b border-line/60 px-2 py-2 font-normal text-ink max-sm:block max-sm:border-0 max-sm:p-0 max-sm:pb-1 max-sm:font-display max-sm:text-title"
                >
                  {renewal.type}
                </th>
                <td
                  role="cell"
                  className={`${cellClass} text-ink-muted`}
                  data-label="Provider"
                >
                  {renewal.provider ?? "—"}
                </td>
                <td
                  role="cell"
                  className={`${cellClass} font-mono tabular-nums text-ink`}
                  data-label="Expires"
                >
                  {formatRecordDate(renewal.expiresOn)}
                </td>
                <td role="cell" className={cellClass} data-label="Status">
                  <span className={status.textClass}>
                    <span aria-hidden="true">{status.symbol}</span>{" "}
                    <span>{status.label}</span>
                  </span>
                </td>
                <td
                  role="cell"
                  className={`${cellClass} font-mono tabular-nums text-ink`}
                  data-label="Cost"
                >
                  {renewal.cost === null ? "—" : formatUsd(renewal.cost)}
                </td>
                <td
                  role="cell"
                  className={`border-b border-line/60 px-2 py-2 ${mobileCell} max-sm:pt-2`}
                  data-label="Actions"
                >
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={(event) => onEdit(renewal, event.currentTarget)}
                      aria-label={`Edit ${renewalName(renewal)}`}
                      className="rounded-control border border-line px-2 py-1 text-label text-ink"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={(event) => onDelete(renewal, event.currentTarget)}
                      aria-label={`Delete ${renewalName(renewal)}`}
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

/**
 * Two renewals can share a type, so the accessible name also names the provider
 * and the expiry date. Otherwise a screen reader hears two identical buttons.
 */
function renewalName(renewal: RenewalResponse): string {
  const provider = renewal.provider === null ? "" : ` from ${renewal.provider}`;

  return `${renewal.type} renewal${provider}, expires ${formatRecordDate(renewal.expiresOn)}`;
}
