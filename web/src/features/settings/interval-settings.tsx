"use client";

import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { displayForStatus } from "@/features/garage/status";
import type {
  CatalogComponentResponse,
  ComponentHealthResponse,
  HealthResponse,
} from "@/lib/api-client";
import { formatMileage } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { saveInterval, resetInterval } from "./api";

type IntervalSettingsProps = {
  health: HealthResponse | null;
  catalog: CatalogComponentResponse[] | null;
  pending: boolean;
  problem: string | null;
  onRetry: () => void;
};

/**
 * US-10: the service intervals of every tracked component, with a reset for
 * each custom one. docs/domain.md and SPEC.md owner decision 3: the intervals
 * are generic service estimates, never sensor readings.
 */
export function IntervalSettings({
  health,
  catalog,
  pending,
  problem,
  onRetry,
}: IntervalSettingsProps) {
  const [announcement, setAnnouncement] = useState("");
  const defaultsByKey = new Map(
    (catalog ?? []).map((component) => [component.key, component]),
  );
  const tracked = (health?.components ?? []).filter(
    (component) => component.group !== "untracked",
  );

  return (
    <section
      aria-labelledby="intervals-heading"
      className="rounded-panel border border-line bg-panel p-4"
    >
      <h2 id="intervals-heading" className="font-display text-title">
        Service intervals
      </h2>
      <p className="mt-1 text-meta text-ink-muted">
        Generic estimates for service and inspection work, not sensor readings.
        Check your owner&apos;s manual.
      </p>

      {/* The saved row remounts from the server reply, so the confirmation has
          to live above it or assistive tech never hears that the save worked. */}
      <p role="status" className="sr-only">
        {announcement}
      </p>

      {pending ? (
        <p role="status" className="mt-4 text-meta text-ink-muted">
          Loading service intervals…
        </p>
      ) : problem !== null ? (
        <div
          role="alert"
          className="mt-4 rounded-control border border-alert/60 bg-alert/10 p-4"
        >
          <p className="text-meta text-alert">{problem}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-2 rounded-control border border-line px-3 py-1.5 text-meta text-ink"
          >
            Try again
          </button>
        </div>
      ) : tracked.length === 0 ? (
        <p className="mt-4 text-meta text-ink-muted">
          No tracked components are available right now.
        </p>
      ) : (
        <ul className="mt-4 space-y-2">
          {tracked.map((component) => (
            <li key={component.key}>
              <IntervalRow
                // The server is the source of truth: a new interval remounts
                // the row, so the inputs always show what was actually stored.
                key={`${component.key}:${component.intervalMiles}:${component.intervalMonths}:${component.isCustomInterval}`}
                component={component}
                defaults={defaultsByKey.get(component.key)}
                onAnnounce={setAnnouncement}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type IntervalRowProps = {
  component: ComponentHealthResponse;
  defaults?: CatalogComponentResponse;
  onAnnounce: (message: string) => void;
};

function IntervalRow({ component, defaults, onAnnounce }: IntervalRowProps) {
  const queryClient = useQueryClient();
  const display = displayForStatus(component.status);
  const headingId = `interval-${component.key}-heading`;
  const milesId = `interval-${component.key}-miles`;
  const monthsId = `interval-${component.key}-months`;
  const errorId = `interval-${component.key}-error`;

  const [miles, setMiles] = useState(customValue(component, "miles"));
  const [months, setMonths] = useState(customValue(component, "months"));
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const milesValue = toDimension(miles);
  const monthsValue = toDimension(months);
  const nothingToSave = milesValue === null && monthsValue === null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProblem(null);
    setPending(true);

    const result = await saveInterval(component.key, milesValue, monthsValue);
    setPending(false);

    if (!result.ok) {
      setProblem(problemText(result.problem.message, result.problem.fieldErrors));
      return;
    }

    // The reply is the recalculated component: patch it now so the status
    // changes in this tick, then refetch so the summary and attention list on
    // /garage follow the same truth. The row remounts from the new interval,
    // so the parent announces the save instead of a row that is about to go.
    applyComponent(queryClient, result.component);
    onAnnounce(
      `${component.name} interval saved: ${savedInterval(milesValue, monthsValue)}.`,
    );
  }

  async function handleReset() {
    setProblem(null);
    setPending(true);

    const result = await resetInterval(component.key);
    setPending(false);

    if (!result.ok) {
      setProblem(result.problem.message);
      return;
    }

    // The 204 carries no body; health is calculated on read, so refetch it.
    // The remounted row shows the restored catalog default.
    void queryClient.invalidateQueries({ queryKey: queryKeys.health });
    onAnnounce(`${component.name} interval reset to the catalog default.`);
  }

  return (
    <form
      id={`interval-${component.key}`}
      aria-labelledby={headingId}
      onSubmit={handleSubmit}
      className="scroll-mt-6 rounded-control border border-line bg-bay p-3"
      noValidate
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 id={headingId} className="text-meta text-ink">
          {component.name}
        </h3>
        <p className={`text-meta ${display.textClass}`}>
          <span aria-hidden="true">{display.symbol}</span> {display.label}
        </p>
      </div>

      <p className="mt-1 font-mono text-label text-ink-muted tabular-nums">
        {defaultText(component, defaults)}
      </p>

      <div className="mt-2 flex flex-wrap items-end gap-2">
        <div>
          <label htmlFor={milesId} className="block text-label text-ink-muted">
            Miles
          </label>
          <input
            id={milesId}
            name={milesId}
            type="number"
            inputMode="numeric"
            min={500}
            max={200_000}
            value={miles}
            placeholder={placeholder(component.intervalMiles, "miles")}
            onChange={(event) => setMiles(event.target.value)}
            aria-invalid={problem ? true : undefined}
            aria-describedby={problem ? errorId : undefined}
            className="w-28 rounded-control border border-line bg-panel px-2 py-1 font-mono text-meta text-ink placeholder:text-ink-muted aria-[invalid=true]:border-alert"
          />
        </div>
        <div>
          <label htmlFor={monthsId} className="block text-label text-ink-muted">
            Months
          </label>
          <input
            id={monthsId}
            name={monthsId}
            type="number"
            inputMode="numeric"
            min={1}
            max={120}
            value={months}
            placeholder={placeholder(component.intervalMonths, "months")}
            onChange={(event) => setMonths(event.target.value)}
            aria-invalid={problem ? true : undefined}
            aria-describedby={problem ? errorId : undefined}
            className="w-24 rounded-control border border-line bg-panel px-2 py-1 font-mono text-meta text-ink placeholder:text-ink-muted aria-[invalid=true]:border-alert"
          />
        </div>

        <button
          type="submit"
          disabled={pending || nothingToSave}
          className="rounded-control bg-scan px-3 py-1.5 text-label font-semibold text-bay disabled:opacity-60"
        >
          Save interval
        </button>
        <button
          type="button"
          onClick={handleReset}
          disabled={pending || !component.isCustomInterval}
          className="rounded-control border border-line px-3 py-1.5 text-label text-ink disabled:opacity-60"
        >
          Reset to default
        </button>
      </div>

      <p className="mt-1 text-label text-ink-muted">
        Leave a field blank to switch that side off. Reset restores both defaults.
      </p>

      {problem ? (
        <p id={errorId} role="alert" className="mt-1 text-label text-alert">
          {problem}
        </p>
      ) : null}
    </form>
  );
}

/**
 * docs/api.md: the PUT answer is the component's new health, so the shared
 * health query is patched at once and then re-read for the derived summary and
 * attention order.
 */
function applyComponent(queryClient: QueryClient, component: ComponentHealthResponse) {
  queryClient.setQueryData<HealthResponse>(queryKeys.health, (current) =>
    current === undefined
      ? current
      : {
          ...current,
          components: current.components.map((item) =>
            item.key === component.key ? component : item,
          ),
        },
  );
  void queryClient.invalidateQueries({ queryKey: queryKeys.health });
}

/** Only a custom row shows stored values; the catalog default stays a placeholder. */
function customValue(component: ComponentHealthResponse, dimension: "miles" | "months"): string {
  if (!component.isCustomInterval) {
    return "";
  }

  const value = dimension === "miles" ? component.intervalMiles : component.intervalMonths;

  return value === null ? "" : String(Number(value));
}

function toDimension(value: string): number | null {
  const trimmed = value.trim();

  return trimmed === "" ? null : Number(trimmed);
}

function placeholder(value: number | string | null, unit: "miles" | "months"): string {
  if (value === null) {
    return "Off";
  }

  return unit === "miles" ? formatMileage(Number(value)) : `${Number(value)} mo`;
}

function defaultText(
  component: ComponentHealthResponse,
  defaults?: CatalogComponentResponse,
): string {
  if (component.isCustomInterval) {
    return "Custom interval in use.";
  }

  if (defaults === undefined) {
    return "Catalog default.";
  }

  const miles =
    defaults.defaultIntervalMiles === null
      ? null
      : `${formatMileage(Number(defaults.defaultIntervalMiles))} mi`;
  const months =
    defaults.defaultIntervalMonths === null
      ? null
      : `${Number(defaults.defaultIntervalMonths)} months`;
  const interval =
    [miles, months].filter((part): part is string => part !== null).join(" / ") || "none";

  return `Catalog default: ${interval}.`;
}

/** A validation failure states which value is wrong; a bare summary does not. */
function problemText(message: string, fieldErrors: Record<string, string[]>): string {
  const firstFieldError = Object.values(fieldErrors).flat()[0];

  return firstFieldError ?? message;
}

/** The saved interval in the same wording the row displays. */
function savedInterval(miles: number | null, months: number | null): string {
  const parts = [
    miles === null ? null : `${formatMileage(miles)} mi`,
    months === null ? null : `${months} months`,
  ].filter((part): part is string => part !== null);

  return parts.length === 0 ? "no interval" : parts.join(" / ");
}
