"use client";

import { componentKeys, findComponent } from "@/features/garage/catalog";
import { hasActiveFilters, type HistoryFilters } from "./filters";
import { SERVICE_CATEGORIES } from "./schema";

type HistoryFilterBarProps = {
  filters: HistoryFilters;
  onChange: (next: Partial<Omit<HistoryFilters, "page">>) => void;
  onClear: () => void;
};

const controlClass =
  "rounded-control border border-line bg-bay px-2 py-1.5 text-meta text-ink";

/** DESIGN.md: labelled controls, sentence case, no filter hidden behind a menu. */
export function HistoryFilterBar({ filters, onChange, onClear }: HistoryFilterBarProps) {
  return (
    <form
      aria-label="Filter service history"
      className="flex flex-wrap items-end gap-3 rounded-panel border border-line bg-panel p-3"
      onSubmit={(event) => event.preventDefault()}
    >
      <label className="grid gap-1 text-label text-ink-muted">
        Component
        <select
          className={controlClass}
          value={filters.component}
          onChange={(event) => onChange({ component: event.target.value })}
        >
          <option value="">All components</option>
          {componentKeys.map((key) => (
            <option key={key} value={key}>
              {findComponent(key).name}
            </option>
          ))}
        </select>
      </label>

      <label className="grid gap-1 text-label text-ink-muted">
        Category
        <select
          className={controlClass}
          value={filters.category}
          onChange={(event) => onChange({ category: event.target.value })}
        >
          <option value="">All categories</option>
          {SERVICE_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
      </label>

      <label className="grid gap-1 text-label text-ink-muted">
        From
        <input
          type="date"
          className={controlClass}
          value={filters.from}
          max={filters.to === "" ? undefined : filters.to}
          onChange={(event) => onChange({ from: event.target.value })}
        />
      </label>

      <label className="grid gap-1 text-label text-ink-muted">
        To
        <input
          type="date"
          className={controlClass}
          value={filters.to}
          min={filters.from === "" ? undefined : filters.from}
          onChange={(event) => onChange({ to: event.target.value })}
        />
      </label>

      {hasActiveFilters(filters) ? (
        <button
          type="button"
          onClick={onClear}
          className="rounded-control border border-line px-3 py-1.5 text-meta text-ink"
        >
          Clear filters
        </button>
      ) : null}
    </form>
  );
}
