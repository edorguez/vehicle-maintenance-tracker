import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Escape a catalog name for a regular expression. The rows are buttons whose
 * accessible name begins with the component name, and names such as
 * "Engine (tune-up)" contain regex syntax.
 */
export function namePrefix(name: string): RegExp {
  return new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`);
}

/** The component panel, shared by the garage tests (SPEC.md /garage). */
export function componentPanel(page: Page): Locator {
  return page.getByRole("region", { name: "Components" });
}

/**
 * US-1: "Explore demo" signs the seeded account in and lands on the garage.
 * The login scene marks itself done in a layout effect, so waiting for it also
 * waits for React hydration; a fast click before that would find no handler.
 */
export async function signInWithDemo(page: Page): Promise<void> {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.locator('[data-motion="done"]').waitFor();

  await page.getByRole("button", { name: "Explore demo" }).click();
  await page.waitForURL("**/garage");
  await expect(page.getByRole("heading", { name: "Garage", level: 1 })).toBeVisible();
  await expect(componentPanel(page)).toBeVisible();
}

/** USD formatting that matches lib/format.ts, so assertions read like the UI. */
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function formatUsd(amount: number | string): string {
  return usd.format(Number(amount));
}
