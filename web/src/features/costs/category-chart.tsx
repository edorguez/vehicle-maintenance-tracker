import type { CategoryTotalResponse } from "@/lib/api-client";
import { formatUsd } from "@/lib/format";

const CHART_WIDTH = 360;
const ROW_HEIGHT = 26;
const LABEL_WIDTH = 92;
const VALUE_WIDTH = 58;
const BAR_MAX = CHART_WIDTH - LABEL_WIDTH - VALUE_WIDTH;

/**
 * All six categories as one small horizontal bar chart. The drawing is hidden
 * from assistive technology; the table below it is the text equivalent, so a
 * screen reader gets exactly the numbers a sighted reader sees.
 */
export function CategoryChart({ categories }: { categories: CategoryTotalResponse[] }) {
  const totals = categories.map((category) => Number(category.total));
  // A zero-only history must not divide by zero; one dollar keeps every bar flat.
  const max = Math.max(...totals, 1);
  const height = categories.length * ROW_HEIGHT + 12;

  return (
    <figure className="mt-3" aria-labelledby="costs-category-caption">
      <figcaption id="costs-category-caption" className="sr-only">
        Spending by category
      </figcaption>

      <svg
        viewBox={`0 0 ${CHART_WIDTH} ${height}`}
        className="h-auto w-full max-w-lg"
        aria-hidden="true"
        focusable="false"
      >
        {categories.map((category, index) => {
          const total = Number(category.total);
          const y = index * ROW_HEIGHT + 6;
          const width = (total / max) * BAR_MAX;

          return (
            <g key={category.category}>
              <text x={0} y={y + 10} fontSize={11} className="fill-ink-muted">
                {category.category}
              </text>
              <rect
                x={LABEL_WIDTH}
                y={y}
                width={BAR_MAX}
                height={12}
                rx={2}
                className="fill-line"
              />
              <rect
                x={LABEL_WIDTH}
                y={y}
                width={width}
                height={12}
                rx={2}
                className="fill-scan"
              />
              <text
                x={CHART_WIDTH}
                y={y + 10}
                fontSize={10}
                textAnchor="end"
                className="fill-ink"
              >
                {formatUsd(total)}
              </text>
            </g>
          );
        })}
      </svg>

      <table className="sr-only">
        <caption>Spending by category, service records only</caption>
        <thead>
          <tr>
            <th scope="col">Category</th>
            <th scope="col">Spent</th>
          </tr>
        </thead>
        <tbody>
          {categories.map((category) => (
            <tr key={category.category}>
              <th scope="row">{category.category}</th>
              <td>{formatUsd(category.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
