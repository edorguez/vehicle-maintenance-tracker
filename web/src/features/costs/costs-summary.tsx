import type { CostStatsResponse } from "@/lib/api-client";
import { formatUsd } from "@/lib/format";

/**
 * The two totals and the record count. Numbers arrive as JSON numbers or string
 * decimals, so they go through `formatUsd` like every other money value.
 */
export function CostsSummary({ stats }: { stats: CostStatsResponse }) {
  return (
    <dl className="mt-3 grid gap-3 sm:grid-cols-3">
      <div className="rounded-control border border-line bg-bay p-3">
        <dt className="text-label uppercase tracking-wide text-ink-muted">All-time</dt>
        <dd className="mt-1 font-mono text-title tabular-nums text-ink">
          {formatUsd(stats.totalAllTime)}
        </dd>
      </div>
      <div className="rounded-control border border-line bg-bay p-3">
        <dt className="text-label uppercase tracking-wide text-ink-muted">
          Last 12 months
        </dt>
        <dd className="mt-1 font-mono text-title tabular-nums text-ink">
          {formatUsd(stats.totalLast12Months)}
        </dd>
      </div>
      <div className="rounded-control border border-line bg-bay p-3">
        <dt className="text-label uppercase tracking-wide text-ink-muted">
          Service records
        </dt>
        <dd className="mt-1 font-mono text-title tabular-nums text-ink">
          {Number(stats.recordCount)}
        </dd>
      </div>
    </dl>
  );
}
