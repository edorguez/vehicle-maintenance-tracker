import { expect, test } from "@playwright/test";
import { uniqueAccount } from "./support/accounts";
import { createVehicle, register } from "./support/api";
import { E2E_MARKER } from "./support/env";
import { componentPanel, namePrefix } from "./support/ui";

/**
 * SPEC.md key flow 3, problem report:
 * click suspension → "Report a problem" → the part turns Needs repair → log the
 * repair → it clears.
 *
 * This spec uses its own account instead of the demo seed, because the seeded
 * suspension already has an open problem (docs/domain.md) and because a fresh
 * car makes the starting status unambiguous. Registration and onboarding run
 * through the API here: the UI path is flow 2's job.
 */
test("problem report: flagging suspension turns it Needs repair and the repair clears it", async ({
  page,
}) => {
  const account = uniqueAccount("problem");
  const repairTitle = `${E2E_MARKER} suspension repair ${Date.now()}`;

  await register(page.request, account);
  await createVehicle(page.request, {
    make: "Honda",
    model: "Civic",
    year: 2020,
    currentMileage: 30000,
  });

  await page.goto("/garage");
  await expect(page.getByRole("heading", { name: "Garage", level: 1 })).toBeVisible();

  const components = componentPanel(page);
  const suspensionRow = components.getByRole("button", {
    name: namePrefix("Suspension"),
  });
  await expect(suspensionRow).toContainText("No data");

  // US-9: the drawer reports a problem for a tracked component.
  await suspensionRow.click();
  const drawer = page.locator('section[aria-labelledby="component-drawer-heading"]');
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText("No service yet");

  await drawer.getByRole("button", { name: "Report a problem" }).click();
  const reportDialog = page.getByRole("dialog");
  await expect(
    reportDialog.getByRole("heading", { name: "Report a problem" }),
  ).toBeVisible();
  await reportDialog
    .getByLabel("What is wrong?")
    .fill(`${E2E_MARKER} Knocking noise from the front left over bumps`);
  await reportDialog.getByRole("button", { name: "Report problem" }).click();
  await expect(reportDialog).toBeHidden();

  // The status is calculated on read, so the drawer and the row both refresh to
  // Needs repair, and the open problem sits above the history.
  await expect(drawer.getByRole("heading", { name: "Open problem" })).toBeVisible();
  await expect(drawer).toContainText("Needs repair");
  await expect(suspensionRow).toContainText("Needs repair");

  // Log the repair from the drawer: a later service record covers the problem.
  await drawer.getByRole("button", { name: "Log service" }).click();
  const logDialog = page.getByRole("dialog");
  await expect(logDialog.getByRole("heading", { name: "Log service" })).toBeVisible();
  await expect(logDialog.getByRole("checkbox", { name: "Suspension" })).toBeChecked();
  await expect(logDialog.getByLabel("Mileage (mi)")).toHaveValue("30000");

  await logDialog.getByLabel("Title").fill(repairTitle);
  await logDialog.getByLabel("Cost (USD)").fill("250");
  await logDialog.getByLabel("Category").selectOption("Repair");
  await logDialog.getByRole("button", { name: "Save service" }).click();
  await expect(logDialog).toBeHidden();

  // The issue is resolved, so the open problem disappears and health recovers.
  await expect(drawer.getByRole("heading", { name: "Open problem" })).toHaveCount(0);
  await expect(drawer).toContainText("Good");
  await expect(suspensionRow).toContainText("Good");
});
