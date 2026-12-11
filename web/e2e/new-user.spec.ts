import { expect, test } from "@playwright/test";
import { uniqueAccount } from "./support/accounts";
import { componentPanel, namePrefix } from "./support/ui";

/**
 * SPEC.md key flow 2, new user:
 * register → onboarding → the garage shows all 13 tracked components "No data",
 * the untracked components "Untracked", and the "Log your first service" prompt.
 *
 * The account is registered with a unique email (support/accounts.ts), so this
 * spec owns its state completely and can run twice without cleanup.
 */
const PARTS = [
  "Engine (tune-up)",
  "Battery",
  "Brakes",
  "Tires and wheels",
  "Suspension",
  "Steering and alignment",
  "Transmission",
  "Exhaust",
];

const FLUIDS = [
  "Engine oil",
  "Coolant",
  "Brake fluid",
  "Transmission fluid",
  "Washer fluid",
];

const UNTRACKED = ["Seats", "Radio and audio", "Body and glass"];

test("new user: register, onboard, then every component starts without data", async ({
  page,
}) => {
  const account = uniqueAccount("new-user");

  // US-2: register with the documented password shape.
  await page.goto("/register");
  await expect(page.getByRole("heading", { name: "Create an account" })).toBeVisible();
  await page.getByLabel("Display name").fill(account.displayName);
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  await page.getByRole("button", { name: "Create account" }).click();

  // US-3: a new account has no car, so the app sends it to onboarding and it
  // cannot reach the garage first.
  await page.waitForURL("**/onboarding");
  await expect(page.getByRole("heading", { name: "Add your car" })).toBeVisible();

  await page.getByLabel("Make").fill("Toyota");
  await page.getByLabel("Model").fill("Corolla");
  await page.getByLabel("Year").fill("2019");
  await page.getByLabel("Current mileage (mi)").fill("52300");
  await page.getByRole("button", { name: "Add my car" }).click();

  await page.waitForURL("**/garage");
  await expect(page.getByRole("heading", { name: "Garage", level: 1 })).toBeVisible();

  const components = componentPanel(page);
  await expect(components).toContainText(
    "No service history yet. Log your first service to start the service-life bars.",
  );

  // The pill opens on Parts. All eight parts and the three untracked rows carry
  // their label, and none of them claims a status it has no record for.
  for (const name of PARTS) {
    await expect(components.getByRole("button", { name: namePrefix(name) })).toContainText(
      "No data",
    );
  }

  for (const name of UNTRACKED) {
    await expect(components.getByRole("button", { name: namePrefix(name) })).toContainText(
      "Untracked",
    );
  }

  // US-8: the pill switches the panel to the five fluids, still with no data.
  await page.getByRole("radio", { name: "Fluids" }).click();

  for (const name of FLUIDS) {
    await expect(components.getByRole("button", { name: namePrefix(name) })).toContainText(
      "No data",
    );
  }
});
