import type { MonthTotalResponse } from "@/lib/api-client";
import { formatMonth, formatUsd } from "@/lib/format";

const CHART_WIDTH = 360;
const CHART_HEIGHT = 152;
const TOP = 8;
const BASELINE = 122;
const PLOT_HEIGHT = BASELINE - TOP;

/**
 * The twelve calendar buckets as one small column chart, oldest left. The table
 * below is the text equivalent and keeps the full month name and amount.
 */
export function MonthChart({ months }: { months: MonthTotalResponse[] }) {
  const totals = months.map((month) => Number(month.total));
  const max = Math.max(...totals, 1);
  const slot = CHART_WIDTH / months.length;
  const barWidth = slot * 0.6;

  return (
    <figure className="mt-3" aria-labelledby="costs-month-caption">
      <figcaption id="costs-month-caption" className="sr-only">
        Last 12 months
      </figcaption>

      <svg
        viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
        className="h-auto w-full max-w-lg"
        aria-hidden="true"
        focusable="false"
      >
        {months.map((month, index) => {
          const total = Number(month.total);
          const height = (total / max) * PLOT_HEIGHT;
          const x = index * slot + (slot - barWidth) / 2;
          // A zero month still gets a hairline so the baseline reads as a chart.
          const barHeight = total > 0 ? Math.max(height, 2) : 1;

          return (
            <g key={month.month}>
              <rect
                x={x}
                y={BASELINE - barHeight}
                width={barWidth}
                height={barHeight}
                rx={2}
                className={total > 0 ? "fill-scan" : "fill-line"}
              />
              <text
                x={index * slot + slot / 2}
                y={BASELINE + 16}
                fontSize={8}
                textAnchor="middle"
                className="fill-ink-muted"
              >
                {formatMonth(month.month).split(" ")[0]}
              </text>
            </g>
          );
        })}
      </svg>

      <table className="sr-only">
        <caption>Spending by month, last 12 months</caption>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">Spent</th>
          </tr>
        </thead>
        <tbody>
          {months.map((month) => (
            <tr key={month.month}>
              <th scope="row">{formatMonth(month.month)}</th>
              <td>{formatUsd(month.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
