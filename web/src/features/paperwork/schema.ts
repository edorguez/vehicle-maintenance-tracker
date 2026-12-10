import { z } from "zod";

/** docs/domain.md: the five renewal types are fixed and case-sensitive. */
export const RENEWAL_TYPES = [
  "Insurance",
  "Registration",
  "Inspection",
  "Warranty",
  "Other",
] as const;

export type RenewalTypeName = (typeof RENEWAL_TYPES)[number];

export const PROVIDER_MAX = 160;
export const NOTES_MAX = 2_000;
export const COST_MAX = 1_000_000;

/**
 * US-11 / docs/domain.md: mirrors the renewal invariants the API enforces, so
 * the form blocks invalid input before the request. Cost is optional, which is
 * why it stays a string here: an empty field means "no cost", not zero.
 */
export const renewalFormSchema = z.object({
  type: z.enum(RENEWAL_TYPES, "Choose a type."),
  provider: z.string().max(PROVIDER_MAX, "Keep the provider to 160 characters."),
  expiresOn: z
    .string("Choose an expiry date.")
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose an expiry date.")
    .refine((value) => value >= "1950-01-01", "Choose a date from 1950 onwards."),
  cost: z
    .string()
    .trim()
    .refine(
      (value) =>
        value === "" ||
        (/^\d+(\.\d{1,2})?$/.test(value) && Number(value) <= COST_MAX),
      "Use up to 1,000,000 with at most 2 decimals, or leave it empty.",
    ),
  notes: z.string().max(NOTES_MAX, "Keep notes to 2000 characters."),
});

export type RenewalFormValues = z.infer<typeof renewalFormSchema>;

/** The form's field names, used to map API ProblemDetails keys back to inputs. */
export const RENEWAL_FORM_FIELDS = [
  "type",
  "provider",
  "expiresOn",
  "cost",
  "notes",
] as const;

export function isRenewalFormField(value: string): value is keyof RenewalFormValues {
  return (RENEWAL_FORM_FIELDS as readonly string[]).includes(value);
}

/** An empty field is no cost at all, never zero. */
export function costFromInput(value: string): number | null {
  const trimmed = value.trim();

  return trimmed === "" ? null : Number(trimmed);
}
