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
export const FIRST_RECORD_DATE = "1950-01-01";

/**
 * docs/domain.md: future-dated records are accepted only up to UTC today + 1
 * day. Calendar days are UTC in V1, so a date string sorts chronologically.
 */
export function latestRecordDate(today: string): string {
  const latest = new Date(`${today}T00:00:00Z`);
  latest.setUTCDate(latest.getUTCDate() + 1);

  return latest.toISOString().slice(0, 10);
}

/** Rejects impossible days such as 2026-02-30, which pass the shape check. */
function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00Z`);

  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * US-4 / docs/domain.md: mirrors the record invariants the API enforces so the
 * form blocks invalid input before the request. Server errors are still mapped
 * back onto the same field names. "Today" is passed in so the date range is
 * deterministic in tests and timezone-independent in the browser.
 */
export function createRecordFormSchema(today: string) {
  const latestDate = latestRecordDate(today);

  return z.object({
    performedOn: z
      .string("Choose a date.")
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.")
      .refine(isCalendarDate, "Choose a date.")
      .refine(
        // Only range-check a real date, so a typo reports one clear message.
        (value) =>
          !isCalendarDate(value) || (value >= FIRST_RECORD_DATE && value <= latestDate),
        `Date must be between ${FIRST_RECORD_DATE} and ${latestDate}.`,
      ),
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
}

export type RecordFormValues = z.infer<ReturnType<typeof createRecordFormSchema>>;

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
