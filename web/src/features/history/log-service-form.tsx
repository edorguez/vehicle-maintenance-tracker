"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Dialog } from "radix-ui";
import { useState, type RefObject } from "react";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import { Button, FormProblem } from "@/components/ui/form";
import { restoreDialogFocus } from "@/components/ui/restore-focus";
import type { CreateServiceRecordRequest, ServiceRecordResponse } from "@/lib/api-client";
import { queryKeys, RECORD_MUTATION_KEYS } from "@/lib/query-keys";
import { useServiceSavedStore } from "@/lib/service-saved";
import { createRecord, loadCatalog, updateRecord } from "./api";
import {
  isRecordFormField,
  recordFormSchema,
  SERVICE_CATEGORIES,
  type RecordFormValues,
  type ServiceCategory,
} from "./schema";

type LogServiceFormProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Present when the history screen opens the form to correct a record. */
  record?: ServiceRecordResponse;
  defaultMileage?: number;
  /** Present when the garage drawer logs service for one component. */
  defaultComponentKeys?: string[];
  /** The control that opened the dialog, so closing can return focus to it. */
  triggerRef?: RefObject<HTMLElement | null>;
};

const COMPONENT_GROUPS = [
  { group: "part", label: "Parts" },
  { group: "fluid", label: "Fluids" },
  { group: "untracked", label: "Other" },
] as const;

const inputClass =
  "w-full rounded-control border border-line bg-bay px-3 py-2 text-body text-ink placeholder:text-ink-muted aria-[invalid=true]:border-alert";

function utcToday(): string {
  return new Date().toISOString().slice(0, 10);
}

function defaultValuesFor(
  record?: ServiceRecordResponse,
  defaultMileage?: number,
  defaultComponentKeys: string[] = [],
): RecordFormValues {
  if (record) {
    return {
      performedOn: record.performedOn,
      mileage: Number(record.mileage),
      title: record.title,
      category: record.category as ServiceCategory,
      cost: Number(record.cost),
      shop: record.shop ?? "",
      notes: record.notes ?? "",
      componentKeys: record.componentKeys,
    };
  }

  return {
    performedOn: utcToday(),
    mileage: defaultMileage ?? 0,
    title: "",
    category: "Maintenance",
    cost: 0,
    shop: "",
    notes: "",
    componentKeys: defaultComponentKeys,
  };
}

/** docs/domain.md: blank optional strings are stored as null. */
function toRequest(values: RecordFormValues): CreateServiceRecordRequest {
  const shop = values.shop.trim();
  const notes = values.notes.trim();

  return {
    performedOn: values.performedOn,
    mileage: values.mileage,
    title: values.title.trim(),
    category: values.category,
    cost: values.cost,
    shop: shop.length > 0 ? shop : null,
    notes: notes.length > 0 ? notes : null,
    componentKeys: values.componentKeys,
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
  step,
  inputMode,
  registration,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  type?: "text" | "number" | "date";
  step?: string;
  inputMode?: "numeric" | "decimal";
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
        step={step}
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
 * US-4: create or correct a service record from any authenticated vehicle
 * route. A valid save invalidates records, health, the vehicle, per-component
 * history and cost totals (lib/query-keys.ts).
 */
export function LogServiceForm({
  open,
  onOpenChange,
  record,
  defaultMileage,
  defaultComponentKeys,
  triggerRef,
}: LogServiceFormProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-bay/85" />
        <Dialog.Content
          onCloseAutoFocus={(event) => restoreDialogFocus(event, triggerRef)}
          className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[min(44rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-panel border border-line bg-panel p-5 text-ink"
        >
          {/* Mounted only while open, so every open starts from fresh defaults. */}
          <LogServiceFields
            onOpenChange={onOpenChange}
            record={record}
            defaultMileage={defaultMileage}
            defaultComponentKeys={defaultComponentKeys}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function LogServiceFields({
  onOpenChange,
  record,
  defaultMileage,
  defaultComponentKeys,
}: {
  onOpenChange: (open: boolean) => void;
  record?: ServiceRecordResponse;
  defaultMileage?: number;
  defaultComponentKeys?: string[];
}) {
  const queryClient = useQueryClient();
  const [problem, setProblem] = useState<string | null>(null);

  const catalog = useQuery({
    queryKey: queryKeys.catalog,
    queryFn: loadCatalog,
    // docs/domain.md: the catalog is fixed for the life of the build.
    staleTime: Infinity,
  });
  const components = catalog.data ?? [];

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RecordFormValues>({
    resolver: zodResolver(recordFormSchema),
    defaultValues: defaultValuesFor(record, defaultMileage, defaultComponentKeys),
  });

  const onSubmit = handleSubmit(async (values) => {
    setProblem(null);
    const body = toRequest(values);

    const result = record
      ? await updateRecord(record.id, body)
      : await createRecord(body);

    if (!result.ok) {
      setProblem(result.problem.message);
      for (const [field, messages] of Object.entries(result.problem.fieldErrors)) {
        if (isRecordFormField(field)) {
          setError(field, { type: "server", message: messages.join(" ") });
        }
      }
      return;
    }

    RECORD_MUTATION_KEYS.forEach((key) => {
      void queryClient.invalidateQueries({ queryKey: key });
    });
    // The garage listens for this to play DESIGN.md's "service saved" moment on
    // the parts that were tagged. A save with no components has nothing to play.
    useServiceSavedStore.getState().markSaved(values.componentKeys);
    onOpenChange(false);
  });

  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <div>
          <Dialog.Title className="font-display text-title">
            {record ? "Edit service" : "Log service"}
          </Dialog.Title>
          <Dialog.Description className="mt-1 text-meta text-ink-muted">
            What was done, when and at what mileage. Components are optional.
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
          <TextField
            id="performedOn"
            label="Date"
            type="date"
            error={errors.performedOn?.message}
            registration={register("performedOn")}
          />
          <TextField
            id="mileage"
            label="Mileage (mi)"
            type="number"
            inputMode="numeric"
            error={errors.mileage?.message}
            registration={register("mileage", { valueAsNumber: true })}
          />
        </div>

        <TextField
          id="title"
          label="Title"
          error={errors.title?.message}
          registration={register("title")}
        />

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="category" className="block text-meta text-ink">
              Category
            </label>
            <select
              id="category"
              {...register("category")}
              aria-invalid={errors.category ? true : undefined}
              aria-describedby={errors.category ? "category-error" : undefined}
              className={inputClass}
            >
              {SERVICE_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
            <FieldError id="category" message={errors.category?.message} />
          </div>

          <TextField
            id="cost"
            label="Cost (USD)"
            type="number"
            step="0.01"
            inputMode="decimal"
            error={errors.cost?.message}
            registration={register("cost", { valueAsNumber: true })}
          />
        </div>

        <TextField
          id="shop"
          label="Shop (optional)"
          error={errors.shop?.message}
          registration={register("shop")}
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

        <fieldset className="space-y-3">
          <legend className="text-meta text-ink">Components (optional)</legend>

          {catalog.isPending ? (
            <p role="status" className="text-label text-ink-muted">
              Loading components…
            </p>
          ) : null}

          {catalog.isError ? (
            <p role="alert" className="text-label text-alert">
              Components could not be loaded. You can still save without them.
            </p>
          ) : null}

          {components.length > 0 ? (
            <div className="space-y-3">
              {COMPONENT_GROUPS.map(({ group, label }) => {
                const items = components.filter((component) => component.group === group);

                if (items.length === 0) {
                  return null;
                }

                return (
                  <div key={group}>
                    <p className="text-label uppercase tracking-wide text-ink-muted">
                      {label}
                    </p>
                    <ul className="mt-1 grid gap-1 sm:grid-cols-2">
                      {items.map((component) => (
                        <li key={component.key}>
                          <label className="flex items-center gap-2 text-meta text-ink">
                            <input
                              type="checkbox"
                              value={component.key}
                              {...register("componentKeys")}
                              className="size-4"
                            />
                            {component.name}
                          </label>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          ) : null}

          {errors.componentKeys ? (
            <p role="alert" className="text-label text-alert">
              {errors.componentKeys.message}
            </p>
          ) : null}
        </fieldset>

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
            Save service
          </Button>
        </div>
      </form>
    </>
  );
}
