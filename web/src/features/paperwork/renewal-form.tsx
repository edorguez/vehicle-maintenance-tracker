"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Dialog } from "radix-ui";
import { useState, type RefObject } from "react";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import { Button, FormProblem } from "@/components/ui/form";
import { restoreDialogFocus } from "@/components/ui/restore-focus";
import type { CreateRenewalRequest, RenewalResponse } from "@/lib/api-client";
import { RENEWAL_MUTATION_KEYS } from "@/lib/query-keys";
import { createRenewalRecord, updateRenewalRecord } from "./api";
import {
  costFromInput,
  isRenewalFormField,
  renewalFormSchema,
  RENEWAL_TYPES,
  type RenewalFormValues,
} from "./schema";

type RenewalFormProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Present when the screen opens the form to correct a renewal. */
  renewal?: RenewalResponse;
  /** The control that opened the dialog, so closing can return focus to it. */
  triggerRef?: RefObject<HTMLElement | null>;
};

const inputClass =
  "w-full rounded-control border border-line bg-bay px-3 py-2 text-body text-ink placeholder:text-ink-muted aria-[invalid=true]:border-alert";

function utcToday(): string {
  return new Date().toISOString().slice(0, 10);
}

function defaultValuesFor(renewal?: RenewalResponse): RenewalFormValues {
  if (renewal) {
    return {
      type: renewal.type as RenewalFormValues["type"],
      provider: renewal.provider ?? "",
      expiresOn: renewal.expiresOn,
      // The API sends a JSON number or a decimal string; the input shows both.
      cost: renewal.cost === null ? "" : String(Number(renewal.cost)),
      notes: renewal.notes ?? "",
    };
  }

  return {
    type: "Insurance",
    provider: "",
    expiresOn: utcToday(),
    cost: "",
    notes: "",
  };
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={`${id}-error`} className="text-label text-alert">
      {message}
    </p>
  ) : null;
}

function TextField({
  id,
  label,
  error,
  hint,
  type = "text",
  inputMode,
  registration,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  type?: "text" | "date";
  inputMode?: "decimal";
  registration: UseFormRegisterReturn;
}) {
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null]
    .filter((value): value is string => value !== null)
    .join(" ");

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-meta text-ink">
        {label}
      </label>
      <input
        id={id}
        type={type}
        inputMode={inputMode}
        {...registration}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={inputClass}
      />
      {hint ? (
        <p id={`${id}-hint`} className="text-label text-ink-muted">
          {hint}
        </p>
      ) : null}
      <FieldError id={id} message={error} />
    </div>
  );
}

/**
 * US-11: keep an insurance, registration, inspection, warranty or other expiry
 * date. docs/domain.md keeps the status derived from that date, so the form
 * never asks for one; a save invalidates renewals and Needs attention.
 */
export function RenewalForm({ open, onOpenChange, renewal, triggerRef }: RenewalFormProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-bay/85" />
        <Dialog.Content
          onCloseAutoFocus={(event) => restoreDialogFocus(event, triggerRef)}
          className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[min(36rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-panel border border-line bg-panel p-5 text-ink"
        >
          {/* Mounted only while open, so every open starts from fresh defaults. */}
          <RenewalFields
            onOpenChange={onOpenChange}
            renewal={renewal}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function RenewalFields({
  onOpenChange,
  renewal,
}: {
  onOpenChange: (open: boolean) => void;
  renewal?: RenewalResponse;
}) {
  const queryClient = useQueryClient();
  const [problem, setProblem] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RenewalFormValues>({
    resolver: zodResolver(renewalFormSchema),
    defaultValues: defaultValuesFor(renewal),
  });

  const onSubmit = handleSubmit(async (values) => {
    setProblem(null);

    const provider = values.provider.trim();
    const notes = values.notes.trim();
    const body: CreateRenewalRequest = {
      type: values.type,
      provider: provider.length > 0 ? provider : null,
      expiresOn: values.expiresOn,
      // An empty cost field means no cost, not zero.
      cost: costFromInput(values.cost),
      notes: notes.length > 0 ? notes : null,
    };

    const result = renewal
      ? await updateRenewalRecord(renewal.id, body)
      : await createRenewalRecord(body);

    if (!result.ok) {
      setProblem(result.problem.message);
      for (const [field, messages] of Object.entries(result.problem.fieldErrors)) {
        if (isRenewalFormField(field)) {
          setError(field, { type: "server", message: messages.join(" ") });
        }
      }
      return;
    }

    RENEWAL_MUTATION_KEYS.forEach((key) => {
      void queryClient.invalidateQueries({ queryKey: key });
    });
    onOpenChange(false);
  });

  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <div>
          <Dialog.Title className="font-display text-title">
            {renewal ? "Edit paperwork" : "Add paperwork"}
          </Dialog.Title>
          <Dialog.Description className="mt-1 text-meta text-ink-muted">
            What expires, when, and who provides it. The status follows the expiry date.
          </Dialog.Description>
        </div>
        <Dialog.Close asChild>
          <button
            type="button"
            className="rounded-control border border-line px-3 py-1 text-label text-ink"
          >
            Close
          </button>
        </Dialog.Close>
      </div>

      <form onSubmit={onSubmit} className="mt-4 space-y-4" noValidate>
        {problem ? <FormProblem>{problem}</FormProblem> : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="type" className="block text-meta text-ink">
              Type
            </label>
            <select
              id="type"
              {...register("type")}
              aria-invalid={errors.type ? true : undefined}
              aria-describedby={errors.type ? "type-error" : undefined}
              className={inputClass}
            >
              {RENEWAL_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
            <FieldError id="type" message={errors.type?.message} />
          </div>

          <TextField
            id="expiresOn"
            label="Expires on"
            type="date"
            error={errors.expiresOn?.message}
            registration={register("expiresOn")}
          />
        </div>

        <TextField
          id="provider"
          label="Provider (optional)"
          error={errors.provider?.message}
          registration={register("provider")}
        />

        <TextField
          id="cost"
          label="Cost (USD, optional)"
          inputMode="decimal"
          hint="Leave empty when the paperwork has no cost of its own."
          error={errors.cost?.message}
          registration={register("cost")}
        />

        <div className="space-y-1.5">
          <label htmlFor="notes" className="block text-meta text-ink">
            Notes (optional)
          </label>
          <textarea
            id="notes"
            rows={3}
            {...register("notes")}
            aria-invalid={errors.notes ? true : undefined}
            aria-describedby={errors.notes ? "notes-error" : undefined}
            className={`${inputClass} resize-y`}
          />
          <FieldError id="notes" message={errors.notes?.message} />
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
          <Dialog.Close asChild>
            <button
              type="button"
              className="rounded-control border border-line px-4 py-2 text-meta text-ink"
            >
              Cancel
            </button>
          </Dialog.Close>
          <Button type="submit" pending={isSubmitting} fullWidth={false}>
            Save paperwork
          </Button>
        </div>
      </form>
    </>
  );
}
