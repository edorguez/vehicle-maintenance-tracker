import { describe, expect, it } from "vitest";
import {
  PAGE_SIZE,
  emptyFilters,
  hasActiveFilters,
  historyQueryString,
  parseHistoryFilters,
} from "./filters";
import { SERVICE_CATEGORIES } from "./schema";

describe("parseHistoryFilters", () => {
  it("returns the defaults for an empty query string", () => {
    const { filters, error } = parseHistoryFilters(new URLSearchParams(""));

    expect(filters).toEqual(emptyFilters);
    expect(error).toBeNull();
  });

  it("keeps a valid component, category, date range and page", () => {
    const params = new URLSearchParams(
      "component=tires&category=Repair&from=2026-01-01&to=2026-12-31&page=3",
    );

    const { filters, error } = parseHistoryFilters(params);

    expect(filters).toEqual({
      component: "tires",
      category: "Repair",
      from: "2026-01-01",
      to: "2026-12-31",
      page: 3,
    });
    expect(error).toBeNull();
  });

  it("drops an unknown component and an unknown category instead of failing the screen", () => {
    const params = new URLSearchParams("component=flux-capacitor&category=Yoga");

    const { filters } = parseHistoryFilters(params);

    expect(filters.component).toBe("");
    expect(filters.category).toBe("");
  });

  it("drops dates that are not real calendar dates", () => {
    const params = new URLSearchParams("from=2026-02-30&to=12-31-2026");

    const { filters } = parseHistoryFilters(params);

    expect(filters.from).toBe("");
    expect(filters.to).toBe("");
  });

  it("drops a page that is not a positive integer", () => {
    expect(parseHistoryFilters(new URLSearchParams("page=0")).filters.page).toBe(1);
    expect(parseHistoryFilters(new URLSearchParams("page=-2")).filters.page).toBe(1);
    expect(parseHistoryFilters(new URLSearchParams("page=abc")).filters.page).toBe(1);
  });

  it("reports a reversed date range because the API rejects it with 400", () => {
    const params = new URLSearchParams("from=2026-12-31&to=2026-01-01");

    const { filters, error } = parseHistoryFilters(params);

    expect(filters.from).toBe("2026-12-31");
    expect(error).toBe("The start date must be on or before the end date.");
  });
});

describe("historyQueryString", () => {
  it("produces an empty string when nothing is filtered", () => {
    expect(historyQueryString(emptyFilters)).toBe("");
  });

  it("keeps only the values that differ from the defaults", () => {
    const query = historyQueryString({
      ...emptyFilters,
      category: "Inspection",
      page: 2,
    });

    expect(new URLSearchParams(query).toString()).toBe("category=Inspection&page=2");
  });

  it("round-trips through the parser", () => {
    const filters = {
      component: "engine-oil",
      category: "Maintenance",
      from: "2026-03-01",
      to: "2026-03-31",
      page: 4,
    };

    expect(parseHistoryFilters(new URLSearchParams(historyQueryString(filters))).filters).toEqual(
      filters,
    );
  });

  it("omits the first page so a fresh filter change does not carry a stale page", () => {
    expect(historyQueryString({ ...emptyFilters, component: "brakes" })).toBe(
      "component=brakes",
    );
  });
});

describe("hasActiveFilters", () => {
  it("is false for the defaults and true once a filter or page changes", () => {
    expect(hasActiveFilters(emptyFilters)).toBe(false);
    expect(hasActiveFilters({ ...emptyFilters, to: "2026-06-30" })).toBe(true);
    expect(hasActiveFilters({ ...emptyFilters, page: 2 })).toBe(true);
  });
});

describe("filters", () => {
  it("uses the six categories the form uses, from docs/domain.md", () => {
    expect(SERVICE_CATEGORIES).toEqual([
      "Maintenance",
      "Repair",
      "Inspection",
      "Upgrade",
      "Cosmetic",
      "Other",
    ]);
  });

  it("asks for one page of twenty records, the API default", () => {
    expect(PAGE_SIZE).toBe(20);
  });
});
