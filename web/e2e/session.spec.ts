import { expect, test } from "@playwright/test";
import { restartApi } from "./support/stack";
import { componentPanel, namePrefix, signInWithDemo } from "./support/ui";

/**
 * US-2 and CONSTRAINTS.md: the auth session survives a page reload and an API
 * restart, and sign-out clears the user state.
 *
 * These cases use the demo account for the session only: signing in writes
 * nothing, and the seeding it triggers is idempotent (docs/domain.md).
 */
test("the session survives a page reload", async ({ page }) => {
  await signInWithDemo(page);

  await page.reload();

  await expect(page).toHaveURL(/\/garage$/);
  await expect(page.getByRole("heading", { name: "Garage", level: 1 })).toBeVisible();
  await expect(
    componentPanel(page).getByRole("button", { name: namePrefix("Tires and wheels") }),
  ).toBeVisible();
});

test("the session survives an API restart", async ({ page }) => {
  // A container restart plus the readiness poll does not fit the default budget.
  test.setTimeout(180_000);
  await signInWithDemo(page);

  // The database and the Data Protection key volumes stay mounted, so the cookie
  // can only be invalid if the product lost something across the restart.
  await restartApi();

  await page.reload();

  await expect(page).toHaveURL(/\/garage$/);
  await expect(page.getByRole("heading", { name: "Garage", level: 1 })).toBeVisible();
  await expect(
    componentPanel(page).getByRole("button", { name: namePrefix("Tires and wheels") }),
  ).toBeVisible();
});

test("sign-out clears the session", async ({ page }) => {
  await signInWithDemo(page);

  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/login");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();

  // The route guard must still reject the signed-in area after the sign-out.
  await page.goto("/garage");
  await page.waitForURL("**/login");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});
