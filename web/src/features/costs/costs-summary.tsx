import type { CostStatsResponse } from "@/lib/api-client";
import { CountUp } from "@/components/ui/count-up";
import { formatUsd } from "@/lib/format";

/**
 * The two totals and the record count. Numbers arrive as JSON numbers or string
 * decimals, so they go through `formatUsd` like every other money value. The
 * totals count up when they change after a saved service (DESIGN.md).
 */
export function CostsSummary({ stats }: { stats: CostStatsResponse }) {
  return (
    <dl className="mt-3 grid gap-3 sm:grid-cols-3">
      <div className="rounded-control border border-line bg-bay p-3">
        <dt className="text-label uppercase tracking-wide text-ink-muted">All-time</dt>
        <dd className="mt-1 font-mono text-title tabular-nums text-ink">
          <CountUp value={stats.totalAllTime} format={formatUsd} />
        </dd>
      </div>
      <div className="rounded-control border border-line bg-bay p-3">
        <dt className="text-label uppercase tracking-wide text-ink-muted">
          Last 12 months
        </dt>
        <dd className="mt-1 font-mono text-title tabular-nums text-ink">
          <CountUp value={stats.totalLast12Months} format={formatUsd} />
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
