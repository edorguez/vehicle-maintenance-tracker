"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { updateOdometer } from "@/features/vehicle/api";
import { formatMileage } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

type OdometerFormProps = {
  currentMileage: number;
};

/**
 * US-13: a manual correction may lower the reading, but docs/domain.md stops it
 * at the highest mileage already on a service record. The API owns that rule;
 * this form shows the field error it returns, so the user learns the floor.
 */
export function OdometerForm({ currentMileage }: OdometerFormProps) {
  const queryClient = useQueryClient();
  const [mileage, setMileage] = useState(String(currentMileage));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);

  // The field is a number input, but an empty value parses to 0 and would save
  // a reading the user never typed. Only a whole number can be submitted.
  const trimmed = mileage.trim();
  const parsed = trimmed === "" ? Number.NaN : Number(mileage);
  const canSave = Number.isInteger(parsed);
  // A disabled Save needs to say why it is disabled.
  const hint =
    trimmed === ""
      ? "Enter a reading to save."
      : canSave
        ? null
        : "Whole miles only. Remove the decimal to save.";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(false);

    if (!canSave) {
      setError("Enter the odometer reading in whole miles.");
      return;
    }

    setPending(true);
    const result = await updateOdometer(parsed);
    setPending(false);

    if (!result.ok) {
      // A range or floor failure names the field; show that message rather than
      // the generic ProblemDetails summary.
      setError(result.problem.fieldErrors.mileage?.join(" ") ?? result.problem.message);
      return;
    }

    queryClient.setQueryData(queryKeys.vehicle, {
      status: "found",
      vehicle: result.vehicle,
    });
    // Statuses are derived from the mileage, so they are recalculated on read.
    void queryClient.invalidateQueries({ queryKey: queryKeys.health });
    setSaved(true);
  }

  return (
    <form
      aria-labelledby="odometer-heading"
      onSubmit={handleSubmit}
      className="space-y-2"
      noValidate
    >
      <p className="text-meta text-ink-muted">
        Current reading{" "}
        <span className="font-mono tabular-nums">{formatMileage(currentMileage)} mi</span>.
        It cannot be set below the highest mileage on a service record.
      </p>

      <div className="flex flex-wrap items-end gap-2">
        <div>
          <label htmlFor="settings-odometer" className="block text-label text-ink-muted">
            Odometer (mi)
          </label>
          <input
            id="settings-odometer"
            name="settings-odometer"
            type="number"
            inputMode="numeric"
            min={0}
            max={2_000_000}
            value={mileage}
            onChange={(event) => {
              setMileage(event.target.value);
              setError(null);
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy(hint, error)}
            className="w-32 rounded-control border border-line bg-bay px-2 py-1 font-mono text-meta text-ink aria-[invalid=true]:border-alert"
          />
          {hint ? (
            <p
              id="settings-odometer-hint"
              role="status"
              className="mt-1 text-label text-ink-muted"
            >
              {hint}
            </p>
          ) : null}
        </div>
        <button
          type="submit"
          disabled={pending || !canSave}
          className="rounded-control bg-scan px-3 py-1.5 text-label font-semibold text-bay disabled:opacity-60"
        >
          Save odometer
        </button>
        {saved ? (
          <p role="status" className="text-label text-good">
            Odometer saved.
          </p>
        ) : null}
      </div>

      {error ? (
        <p id="settings-odometer-error" role="alert" className="text-label text-alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}

/** A hint explains a disabled Save; an error explains a rejected submit. */
function describedBy(hint: string | null, error: string | null): string | undefined {
  const ids = [
    hint === null ? null : "settings-odometer-hint",
    error === null ? null : "settings-odometer-error",
  ].filter((id): id is string => id !== null);

  return ids.length === 0 ? undefined : ids.join(" ");
}
