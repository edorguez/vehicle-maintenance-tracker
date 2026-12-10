"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Button, Field, FormProblem } from "@/components/ui/form";
import type { FieldErrors } from "@/features/auth/problem";
import { updateVehicle } from "@/features/vehicle/api";
import type { VehicleResponse } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

type VehicleDetailsFormProps = {
  vehicle: VehicleResponse;
};

/** An optional field arrives as `null` from the API and leaves as `null`, never "". */
function optional(value: string): string | null {
  const trimmed = value.trim();

  return trimmed.length > 0 ? trimmed : null;
}

/**
 * docs/api.md: PUT /vehicle owns make, model, year, nickname, plate, VIN and
 * notes. The odometer is a separate request, so this form never sends it.
 */
export function VehicleDetailsForm({ vehicle }: VehicleDetailsFormProps) {
  const queryClient = useQueryClient();
  const [make, setMake] = useState(vehicle.make);
  const [model, setModel] = useState(vehicle.model);
  const [year, setYear] = useState(String(Number(vehicle.year)));
  const [nickname, setNickname] = useState(vehicle.nickname ?? "");
  const [plate, setPlate] = useState(vehicle.plate ?? "");
  const [vin, setVin] = useState(vehicle.vin ?? "");
  const [notes, setNotes] = useState(vehicle.notes ?? "");
  const [problem, setProblem] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setProblem(null);
    setFieldErrors({});
    setSaved(false);

    const result = await updateVehicle({
      make,
      model,
      year: Number(year),
      nickname: optional(nickname),
      plate: optional(plate),
      vin: optional(vin),
      notes: optional(notes),
    });

    setPending(false);

    if (!result.ok) {
      setProblem(result.problem.message);
      setFieldErrors(result.problem.fieldErrors);
      return;
    }

    queryClient.setQueryData(queryKeys.vehicle, {
      status: "found",
      vehicle: result.vehicle,
    });
    setSaved(true);
  }

  return (
    <form
      aria-labelledby="car-details-heading"
      onSubmit={handleSubmit}
      className="space-y-3"
      noValidate
    >
      <h2 id="car-details-heading" className="font-display text-title">
        Car details
      </h2>

      {problem !== null && Object.keys(fieldErrors).length === 0 ? (
        <FormProblem>{problem}</FormProblem>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          id="make"
          label="Make"
          type="text"
          autoComplete="off"
          value={make}
          onChange={setMake}
          errors={fieldErrors.make}
        />
        <Field
          id="model"
          label="Model"
          type="text"
          autoComplete="off"
          value={model}
          onChange={setModel}
          errors={fieldErrors.model}
        />
        <Field
          id="year"
          label="Year"
          type="number"
          inputMode="numeric"
          autoComplete="off"
          value={year}
          onChange={setYear}
          errors={fieldErrors.year}
        />
        <Field
          id="nickname"
          label="Nickname (optional)"
          type="text"
          autoComplete="off"
          value={nickname}
          onChange={setNickname}
          errors={fieldErrors.nickname}
        />
        <Field
          id="plate"
          label="Plate (optional)"
          type="text"
          autoComplete="off"
          value={plate}
          onChange={setPlate}
          errors={fieldErrors.plate}
        />
        <Field
          id="vin"
          label="VIN (optional)"
          type="text"
          autoComplete="off"
          value={vin}
          onChange={setVin}
          errors={fieldErrors.vin}
          hint="17 characters, no I, O or Q."
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="notes" className="block text-meta text-ink">
          Vehicle notes (optional)
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={4}
          maxLength={2000}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          aria-invalid={fieldErrors.notes ? true : undefined}
          aria-describedby={fieldErrors.notes ? "notes-error" : "notes-hint"}
          className="w-full rounded-control border border-line bg-bay px-3 py-2 text-body text-ink placeholder:text-ink-muted aria-[invalid=true]:border-alert"
          placeholder="Anything worth remembering: tire brand, oil weight, shop preference…"
        />
        <p id="notes-hint" className="text-label text-ink-muted">
          Up to 2,000 characters.
        </p>
        {fieldErrors.notes ? (
          <p id="notes-error" className="text-label text-alert">
            {fieldErrors.notes.join(" ")}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" pending={pending} variant="primary" fullWidth={false}>
          Save details
        </Button>
        {saved ? (
          <p role="status" className="text-meta text-good">
            Car details saved.
          </p>
        ) : null}
      </div>
    </form>
  );
}
