"use client";

import { useState, type FormEvent } from "react";
import { formatMileage } from "@/lib/format";
import type { VehicleResult } from "@/features/vehicle/api";

type OdometerProps = {
  mileage: number;
  onSave: (mileage: number) => Promise<VehicleResult>;
};

/**
 * Header odometer (US-13). The reading is shown as data; editing opens an
 * inline form so the header stays on one line on desktop and wraps gracefully.
 */
export function Odometer({ mileage, onSave }: OdometerProps) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(mileage));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // An empty number input parses to 0, which would save a reading the user
  // never typed; only a whole number can be submitted.
  const trimmed = value.trim();
  const parsed = trimmed === "" ? Number.NaN : Number(value);
  const canSave = Number.isInteger(parsed);
  // A disabled Save needs to say why it is disabled, otherwise the only feedback
  // is a dead control.
  const hint =
    trimmed === ""
      ? "Enter a reading to save."
      : canSave
        ? null
        : "Whole miles only. Remove the decimal to save.";

  function startEditing() {
    setValue(String(mileage));
    setError(null);
    setEditing(true);
  }

  function cancel() {
    setEditing(false);
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!canSave) {
      setError("Enter the odometer reading in whole miles.");
      return;
    }

    setPending(true);

    const result = await onSave(parsed);

    setPending(false);
    if (result.ok) {
      setEditing(false);
      return;
    }

    // A floor rejection names the mileage field; show that instead of the
    // generic ProblemDetails summary.
    setError(result.problem.fieldErrors.mileage?.join(" ") ?? result.problem.message);
  }

  if (!editing) {
    return (
      <div className="flex items-baseline gap-2">
        <p className="font-mono text-meta text-ink">
          <span className="sr-only">Current mileage </span>
          {formatMileage(mileage)} mi
        </p>
        <button
          type="button"
          onClick={startEditing}
          className="text-label text-scan underline underline-offset-4"
        >
          Update
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-2" noValidate>
      <div>
        <label htmlFor="odometer" className="block text-label text-ink-muted">
          Odometer (mi)
        </label>
        <input
          id="odometer"
          name="odometer"
          type="number"
          inputMode="numeric"
          min={0}
          max={2_000_000}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setError(null);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(hint, error)}
          className="w-28 rounded-control border border-line bg-bay px-2 py-1 font-mono text-meta text-ink aria-[invalid=true]:border-alert"
        />
        {hint ? (
          <p id="odometer-hint" role="status" className="text-label text-ink-muted">
            {hint}
          </p>
        ) : null}
      </div>
      <button
        type="submit"
        disabled={pending || !canSave}
        className="rounded-control bg-scan px-3 py-1 text-label font-semibold text-bay disabled:opacity-60"
      >
        Save
      </button>
      <button
        type="button"
        onClick={cancel}
        disabled={pending}
        className="rounded-control border border-line px-3 py-1 text-label text-ink disabled:opacity-60"
      >
        Cancel
      </button>
      {error ? (
        <p id="odometer-error" role="alert" className="basis-full text-label text-alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}

/** A hint explains a disabled Save; an error explains a rejected submit. */
function describedBy(hint: string | null, error: string | null): string | undefined {
  const ids = [hint === null ? null : "odometer-hint", error === null ? null : "odometer-error"]
    .filter((id): id is string => id !== null);

  return ids.length === 0 ? undefined : ids.join(" ");
}
