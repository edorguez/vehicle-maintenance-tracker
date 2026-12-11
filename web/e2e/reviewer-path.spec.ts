import { expect, test, type APIRequestContext } from "@playwright/test";
import { costs, signInAsDemo } from "./support/api";
import { assertDemoSeed, resetDemoMutations } from "./support/demo";
import { BASE_URL, E2E_MARKER } from "./support/env";
import { componentPanel, formatUsd, namePrefix } from "./support/ui";

/**
 * SPEC.md key flow 1, the reviewer path:
 * login → Explore demo → the diagnostic sweep reveals statuses → click the red
 * tires → the drawer shows their history → Log service → save → the tires turn
 * green → cost totals update.
 *
 * The demo account is the only shared, mutable state in the suite, so this spec
 * resets it explicitly: before the run (leftovers from a killed run) and after
 * every test (the record the flow logs), instead of assuming a pristine demo.
 */
const runId = `${Date.now()}`;
const recordTitle = `${E2E_MARKER} tire replacement ${runId}`;

let demoApi: APIRequestContext;

test.beforeAll(async ({ playwright }) => {
  demoApi = await playwright.request.newContext({ baseURL: BASE_URL });
  await signInAsDemo(demoApi);
  await resetDemoMutations(demoApi);
  await assertDemoSeed(demoApi);
});

test.afterAll(async () => {
  await demoApi?.dispose();
});

test.afterEach(async () => {
  // The seeded demo state is derived from its records, so deleting the record
  // this test logged restores the tires to the status the next run expects.
  if (demoApi) {
    await resetDemoMutations(demoApi);
  }
});

test("reviewer path: demo statuses, tire history, save turns them green, costs update", async ({
  page,
}) => {
  const before = await costs(demoApi);

  // US-1: one click opens the seeded garage.
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  // The scene marks itself done in a layout effect, so this also proves React
  // has hydrated and the "Explore demo" handler exists.
  await page.locator('[data-motion="done"]').waitFor();
  await page.getByRole("button", { name: "Explore demo" }).click();
  await page.waitForURL("**/garage");
  await expect(page.getByRole("heading", { name: "Garage", level: 1 })).toBeVisible();

  // US-6: the diagnostic sweep reveals every status as text, not colour alone.
  // Reduced motion (playwright.config.ts) turns the sweep into its end state.
  const components = componentPanel(page);
  const tiresRow = components.getByRole("button", { name: namePrefix("Tires and wheels") });
  await expect(tiresRow).toContainText("Overdue");
  await expect(
    components.getByRole("button", { name: namePrefix("Suspension") }),
  ).toContainText("Needs repair");

  const rail = page.getByRole("complementary", { name: "Needs attention" });
  await expect(rail.getByRole("button", { name: namePrefix("Suspension") })).toBeVisible();

  // US-7: clicking the red tires opens the drawer with that component's history.
  await tiresRow.click();
  const drawer = page.locator('section[aria-labelledby="component-drawer-heading"]');
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText("Tire rotation and alignment");

  // US-4: log the replacement from the drawer. The drawer hands today's mileage
  // and this component in as defaults, so the save is about the fields only.
  await drawer.getByRole("button", { name: "Log service" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Log service" })).toBeVisible();
  await expect(dialog.getByRole("checkbox", { name: "Tires and wheels" })).toBeChecked();
  await expect(dialog.getByLabel("Mileage (mi)")).toHaveValue("52300");

  await dialog.getByLabel("Title").fill(recordTitle);
  await dialog.getByLabel("Cost (USD)").fill("540");
  await dialog.getByLabel("Category").selectOption("Repair");
  await dialog.getByRole("button", { name: "Save service" }).click();
  await expect(dialog).toBeHidden();

  // SPEC.md reviewer path: the tires turn green without a reload, both in the
  // drawer and on the component panel row that mirrors the car.
  await expect(drawer).toContainText("Good");
  await expect(tiresRow).toContainText("Good");

  // US-12: the costs screen reflects the new record. Totals are compared with
  // the API before and after, so an unrelated drift on the shared demo volume
  // cannot make this assertion lie.
  await drawer.getByRole("button", { name: "Close component details" }).click();
  await page.getByRole("link", { name: "Costs" }).click();
  await expect(page.getByRole("heading", { name: "Costs", level: 1 })).toBeVisible();

  const after = await costs(demoApi);
  expect(Number(after.totalAllTime)).toBe(Number(before.totalAllTime) + 540);
  expect(Number(after.recordCount)).toBe(Number(before.recordCount) + 1);
  await expect(page.getByText(formatUsd(after.totalAllTime)).first()).toBeVisible();
});
