import type { CostStatsResponse } from "@/lib/api-client";
import { CategoryChart } from "./category-chart";
import { CostsSummary } from "./costs-summary";
import { MonthChart } from "./month-chart";

/**
 * SPEC.md /costs: totals, by category and the last 12 months. Only service
 * records are counted, and the screen says so: renewal costs live on Paperwork
 * and never reach this report (docs/api.md).
 */
export function CostsReport({ stats }: { stats: CostStatsResponse }) {
  const recordCount = Number(stats.recordCount);

  return (
    <div className="mt-4 space-y-4">
      <section
        aria-labelledby="costs-totals-heading"
        className="rounded-panel border border-line bg-panel p-4"
      >
        <h2 id="costs-totals-heading" className="font-display text-title">
          Totals
        </h2>
        <CostsSummary stats={stats} />
        <p className="mt-3 text-meta text-ink-muted">
          Only service records count. Insurance, registration, inspection and warranty
          costs are tracked on Paperwork and never included here.
        </p>
        {recordCount === 0 ? (
          <p className="mt-2 text-meta text-ink-muted">
            No service records yet. Log your first service and its cost appears here.
          </p>
        ) : null}
      </section>

      {recordCount === 0 ? null : (
        <>
          <section
            aria-labelledby="costs-category-heading"
            className="rounded-panel border border-line bg-panel p-4"
          >
            <h2 id="costs-category-heading" className="font-display text-title">
              By category
            </h2>
            <p className="mt-1 text-meta text-ink-muted">
              All time, all six categories, zeros included.
            </p>
            <CategoryChart categories={stats.byCategory} />
          </section>

          <section
            aria-labelledby="costs-month-heading"
            className="rounded-panel border border-line bg-panel p-4"
          >
            <h2 id="costs-month-heading" className="font-display text-title">
              Last 12 months
            </h2>
            <p className="mt-1 text-meta text-ink-muted">
              The current UTC calendar month and the eleven before it, not a rolling
              year.
            </p>
            <MonthChart months={stats.byMonth} />
          </section>
        </>
      )}
    </div>
  );
}
