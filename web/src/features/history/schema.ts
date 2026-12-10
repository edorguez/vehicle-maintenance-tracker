import { z } from "zod";

/** docs/domain.md: the six record categories are fixed and case-sensitive. */
export const SERVICE_CATEGORIES = [
  "Maintenance",
  "Repair",
  "Inspection",
  "Upgrade",
  "Cosmetic",
  "Other",
] as const;

export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

export const MILEAGE_MAX = 2_000_000;
export const COST_MAX = 1_000_000;
export const TITLE_MAX = 120;
export const SHOP_MAX = 160;
export const NOTES_MAX = 2_000;

/**
 * US-4 / docs/domain.md: mirrors the record invariants the API enforces so the
 * form blocks invalid input before the request. Server errors are still mapped
 * back onto the same field names.
 */
export const recordFormSchema = z.object({
  performedOn: z
    .string("Choose a date.")
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date."),
  mileage: z
    .number("Enter the mileage.")
    .int("Use whole miles.")
    .min(0, "Mileage cannot be negative.")
    .max(MILEAGE_MAX, "Mileage cannot exceed 2,000,000."),
  title: z
    .string("Enter a title.")
    .max(TITLE_MAX, "Keep the title to 120 characters.")
    .refine((value) => value.trim().length > 0, "Enter a title."),
  category: z.enum(SERVICE_CATEGORIES, "Choose a category."),
  cost: z
    .number("Enter the cost.")
    .min(0, "Cost cannot be negative.")
    .max(COST_MAX, "Cost cannot exceed 1,000,000.")
    .refine(
      (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6,
      "Use at most 2 decimals.",
    ),
  shop: z.string().max(SHOP_MAX, "Keep the shop to 160 characters."),
  notes: z.string().max(NOTES_MAX, "Keep notes to 2000 characters."),
  componentKeys: z.array(z.string()),
});

export type RecordFormValues = z.infer<typeof recordFormSchema>;

/** The form's field names, used to map API ProblemDetails keys back to inputs. */
export const RECORD_FORM_FIELDS = [
  "performedOn",
  "mileage",
  "title",
  "category",
  "cost",
  "shop",
  "notes",
  "componentKeys",
] as const;

export function isRecordFormField(value: string): value is keyof RecordFormValues {
  return (RECORD_FORM_FIELDS as readonly string[]).includes(value);
}
