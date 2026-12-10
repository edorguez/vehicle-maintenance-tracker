/**
 * Filter state for /history lives in the URL so a reload, a bookmark or the
 * back button restores the same view (Task 15). docs/api.md defines the query
 * parameters: `component`, `category`, `from`, `to`, `page`, `pageSize`.
 */
import { componentKeys } from "@/features/garage/catalog";
import { SERVICE_CATEGORIES, type ServiceCategory } from "./schema";

/** docs/api.md: the list default; pageSize stays fixed so paging stays simple. */
export const PAGE_SIZE = 20;

export type HistoryFilters = {
  /** Catalog key, or "" for every component. */
  component: string;
  /** Record category, or "" for every category. */
  category: string;
  /** Inclusive first day, or "" for open. */
  from: string;
  /** Inclusive last day, or "" for open. */
  to: string;
  page: number;
};

export const emptyFilters: HistoryFilters = {
  component: "",
  category: "",
  from: "",
  to: "",
  page: 1,
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const RANGE_ERROR = "The start date must be on or before the end date.";

/** A date input value is only usable when it is a real calendar day. */
export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00Z`);

  return (
    !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value
  );
}

function readPage(value: string | null): number {
  const page = Number(value);

  return Number.isInteger(page) && page >= 1 ? page : 1;
}

/**
 * Unknown values are dropped rather than surfaced as errors: a stale link
 * should land on a usable screen. A reversed range is the one case the screen
 * must explain, because docs/api.md answers it with 400.
 */
export function parseHistoryFilters(params: URLSearchParams): {
  filters: HistoryFilters;
  error: string | null;
} {
  const component = params.get("component") ?? "";
  const category = params.get("category") ?? "";
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";

  const filters: HistoryFilters = {
    component: componentKeys.includes(component as never) ? component : "",
    category: SERVICE_CATEGORIES.includes(category as ServiceCategory) ? category : "",
    from: isIsoDate(from) ? from : "",
    to: isIsoDate(to) ? to : "",
    page: readPage(params.get("page")),
  };

  const reversed = filters.from !== "" && filters.to !== "" && filters.from > filters.to;

  return { filters, error: reversed ? RANGE_ERROR : null };
}

/** Defaults are omitted so the URL stays short and readable. */
export function historyQueryString(filters: HistoryFilters): string {
  const params = new URLSearchParams();

  if (filters.component !== "") params.set("component", filters.component);
  if (filters.category !== "") params.set("category", filters.category);
  if (filters.from !== "") params.set("from", filters.from);
  if (filters.to !== "") params.set("to", filters.to);
  if (filters.page > 1) params.set("page", String(filters.page));

  return params.toString();
}

export function hasActiveFilters(filters: HistoryFilters): boolean {
  return (
    filters.component !== "" ||
    filters.category !== "" ||
    filters.from !== "" ||
    filters.to !== "" ||
    filters.page > 1
  );
}
