"use client";

import { useQuery } from "@tanstack/react-query";
import { loadCostStats } from "@/features/costs/api";
import { CostsReport } from "@/features/costs/costs-report";
import { queryKeys } from "@/lib/query-keys";

/**
 * US-12 / SPEC.md /costs: all-time and last-12-calendar-month service-record
 * totals, by category and by month. The shared costs key is invalidated by
 * record saves and deletes, so the totals refresh without a reload.
 */
export default function CostsPage() {
  const costsQuery = useQuery({ queryKey: queryKeys.costs, queryFn: loadCostStats });

  return (
    <div className="mx-auto max-w-4xl">
      <header>
        <h1 className="font-display text-heading">Costs</h1>
        <p className="mt-1 text-meta text-ink-muted">
          Service records only. Renewal costs are not included.
        </p>
      </header>

      {costsQuery.isPending ? (
        <p role="status" className="mt-4 text-meta text-ink-muted">
          Loading costs…
        </p>
      ) : null}

      {costsQuery.isError ? (
        <div className="mt-4">
          <p
            role="alert"
            className="rounded-control border border-alert/60 bg-alert/10 px-3 py-2 text-meta text-alert"
          >
            {costsQuery.error.message}
          </p>
          <button
            type="button"
            onClick={() => {
              void costsQuery.refetch();
            }}
            className="mt-2 rounded-control border border-line px-3 py-1.5 text-meta text-ink"
          >
            Try again
          </button>
        </div>
      ) : null}

      {costsQuery.data ? <CostsReport stats={costsQuery.data} /> : null}
    </div>
  );
}
