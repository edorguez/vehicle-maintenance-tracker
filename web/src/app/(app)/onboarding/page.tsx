"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Field, FormProblem } from "@/components/ui/form";
import type { FieldErrors } from "@/features/auth/problem";
import { createVehicle } from "@/features/vehicle/api";

function optional(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** US-3: a new account adds its one car before the garage can open. */
export default function OnboardingPage() {
  const router = useRouter();
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");
  const [currentMileage, setCurrentMileage] = useState("");
  const [nickname, setNickname] = useState("");
  const [plate, setPlate] = useState("");
  const [vin, setVin] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setProblem(null);
    setFieldErrors({});

    const result = await createVehicle({
      make,
      model,
      year: Number(year),
      currentMileage: Number(currentMileage),
      nickname: optional(nickname),
      plate: optional(plate),
      vin: optional(vin),
    });

    setPending(false);
    if (result.ok) {
      router.replace("/garage");
      router.refresh();
      return;
    }

    setProblem(result.problem.message);
    setFieldErrors(result.problem.fieldErrors);
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-bay p-6 text-ink">
      <div className="w-full max-w-md space-y-6">
        <header className="space-y-1">
          <p className="text-label uppercase tracking-wide text-scan">
            Vehicle Maintenance Tracker
          </p>
          <h1 className="text-heading">Add your car</h1>
          <p className="text-meta text-ink-muted">
            One car per account. Maintenance history starts from here.
          </p>
        </header>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {problem ? <FormProblem>{problem}</FormProblem> : null}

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

          <div className="grid grid-cols-2 gap-3">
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
              id="currentMileage"
              label="Current mileage (mi)"
              type="number"
              inputMode="numeric"
              autoComplete="off"
              value={currentMileage}
              onChange={setCurrentMileage}
              errors={fieldErrors.currentMileage}
            />
          </div>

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

          <Button type="submit" pending={pending}>
            Add my car
          </Button>
        </form>
      </div>
    </main>
  );
}
