#!/usr/bin/env node
/**
 * Keyboard run for the Task 28 reviewer path:
 * /login → /garage → drawer → log a service → /history → /settings → /costs →
 * /paperwork.
 *
 * Everything here is driven through the keyboard after a control receives focus
 * with .focus(): Tab moves the focus, Enter/Space activates, Escape closes.
 * The run also proves the two things automated axe cannot: focus is visible,
 * and both the dialogs and the drawer keep Tab inside themselves.
 *
 * Mutates the demo account only: the logged record is deleted again through the
 * history screen. Needs a running stack (compose or `pnpm dev` + API).
 */

import { chromium } from "@playwright/test";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";

function log(message) {
  process.stdout.write(`${message}\n`);
}

function check(condition, message) {
  if (!condition) {
    throw new Error(message);
  }

  log(`PASS ${message}`);
}

async function activeElement(page) {
  return page.evaluate(() => {
    const element = document.activeElement;

    if (!(element instanceof HTMLElement)) {
      return null;
    }

    const style = getComputedStyle(element);

    return {
      tag: element.tagName.toLowerCase(),
      id: element.id,
      name:
        element.getAttribute("aria-label") ??
        (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement
          ? element.labels?.[0]?.textContent?.trim()
          : null) ??
        element.textContent?.trim().slice(0, 80) ??
        "",
      outline: `${style.outlineStyle} ${style.outlineWidth}`,
      inDrawer: element.closest('section[aria-labelledby="component-drawer-heading"]') !== null,
      inDialog: element.closest('[role="dialog"]') !== null,
      // Next's development overlay is injected only by `next dev`; it is not a
      // product control, so the run skips it when the stack runs in dev mode.
      inDevOverlay: element.closest("nextjs-portal") !== null,
      isBody: element === document.body,
    };
  });
}

/** Presses Tab until `wanted` is among the focused names; also checks focus. */
async function tabTo(page, wanted, max = 60) {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  });

  const seen = [];

  for (let step = 0; step < max; step += 1) {
    await page.keyboard.press("Tab");
    const focused = await activeElement(page);

    if (focused === null || focused.isBody) {
      throw new Error(`Tab landed on <body> after ${step + 1} presses; wanted ${wanted}.`);
    }

    if (focused.inDevOverlay) {
      continue;
    }

    check(
      focused.outline !== "none 0px" && !focused.outline.startsWith("none"),
      `focus ring visible on ${focused.tag} "${focused.name.slice(0, 40)}"`,
    );

    seen.push(focused.name);

    if (focused.name.includes(wanted)) {
      return focused;
    }
  }

  throw new Error(
    `Never reached "${wanted}" after ${max} Tab presses. Saw: ${seen.join(" | ")}`,
  );
}

/**
 * Waits until focus is on this exact element, then passes. Identity, not a
 * label substring: `<body>` contains every label on the page, so a substring
 * match would pass while focus had fallen out of the restored control.
 */
async function expectFocused(page, locator, message, timeout = 2000) {
  const node = await locator.elementHandle();

  if (node === null) {
    throw new Error(`${message}: the expected control is not in the page.`);
  }

  try {
    await page.waitForFunction(
      (target) => document.activeElement === target,
      node,
      { timeout },
    );
  } catch {
    const active = await activeElement(page);
    const where =
      active === null
        ? "no element"
        : `${active.tag}${active.id === "" ? "" : `#${active.id}`} "${active.name.slice(0, 60)}"`;

    throw new Error(`${message}: focus is on ${where}, not the expected control.`);
  }

  check(true, message);
}

async function press(page, locator) {
  await locator.focus();
  await page.keyboard.press("Enter");
}

/** Tab cycles inside the given container instead of escaping to the page. */
async function keepsFocusInside(page, flag, presses = 14) {
  for (let pressCount = 0; pressCount < presses; pressCount += 1) {
    await page.keyboard.press("Tab");
    const focused = await activeElement(page);

    check(
      focused !== null && focused[flag],
      `Tab ${pressCount + 1} stays inside the ${flag === "inDialog" ? "dialog" : "drawer"}`,
    );
  }
}

async function main() {
  const browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL ?? "chrome",
  });
  const context = await browser.newContext({
    reducedMotion: "reduce",
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();
  const title = `Keyboard path ${Date.now()}`;

  try {
    // /login: type in both fields, then activate Explore demo.
    await page.goto(new URL("/login", BASE_URL).toString(), {
      waitUntil: "domcontentloaded",
    });
    await page.getByRole("heading", { name: "Sign in" }).waitFor();
    // The scene marks "done" in a layout effect, so this also waits for React
    // hydration; without it a fast Enter can land before the handlers exist.
    await page.locator('[data-motion="done"]').waitFor();

    const email = await tabTo(page, "Email");
    check(email.id === "email", "first Tab lands on Email");
    await page.keyboard.type("keyboard@example.com");

    await page.keyboard.press("Tab");
    const password = await activeElement(page);
    check(password?.id === "password", "Tab moves from Email to Password");
    await page.keyboard.type("NotUsed!2345");

    const demo = page.getByRole("button", { name: "Explore demo" });
    await tabTo(page, "Explore demo");
    await press(page, demo);
    await page.waitForURL("**/garage", { timeout: 20_000 });
    await page.getByRole("heading", { name: "Garage", level: 1 }).waitFor();
    check(true, "/login hands over to /garage through Explore demo");

    // /garage: every header control and the pill are in the Tab order.
    const components = page.getByRole("region", { name: "Components" });
    await components
      .getByRole("button", { name: /Tires and wheels/ })
      .waitFor();

    for (const wanted of ["Log service", "Sign out", "Parts"]) {
      const focused = await tabTo(page, wanted);
      check(focused !== null, `Tab reaches "${wanted}"`);
    }

    // The pill is one radio group with a roving tab stop, so the second option
    // is reached with the arrow keys rather than a second Tab stop.
    await page.keyboard.press("ArrowRight");
    let pill = await activeElement(page);
    check(pill?.name === "Fluids", "ArrowRight moves the pill from Parts to Fluids");
    await page.keyboard.press("ArrowLeft");
    pill = await activeElement(page);
    check(pill?.name === "Parts", "ArrowLeft moves the pill back to Parts");

    const tireEntry = await tabTo(page, "Tires and wheels");
    check(tireEntry !== null, 'Tab reaches "Tires and wheels"');

    // Drawer: opens on Enter, traps Tab, Escape returns focus to the row.
    const tireRow = components.getByRole("button", { name: /Tires and wheels/ });
    await press(page, tireRow);
    await page.locator("#component-drawer-heading").waitFor();

    const drawerFocus = await activeElement(page);
    check(drawerFocus?.inDrawer === true, "the drawer takes focus when it opens");
    await keepsFocusInside(page, "inDrawer");
    await page.keyboard.press("Escape");
    await page
      .locator("#component-drawer-heading")
      .waitFor({ state: "detached" });
    await expectFocused(
      page,
      tireRow,
      "Escape closes the drawer and restores focus to its row",
    );

    // Log a service from the drawer, entirely by keyboard.
    await press(page, tireRow);
    await page.locator("#component-drawer-heading").waitFor();
    const drawerLog = page
      .locator('section[aria-labelledby="component-drawer-heading"]')
      .getByRole("button", { name: "Log service" });
    await press(page, drawerLog);

    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    await keepsFocusInside(page, "inDialog", 12);

    await page.getByLabel("Title").focus();
    await page.keyboard.type(title);
    await page.getByLabel("Mileage (mi)").focus();
    await page.keyboard.press(process.platform === "darwin" ? "Meta+a" : "Control+a");
    await page.keyboard.type("52300");
    await press(page, page.getByRole("button", { name: "Save service" }));
    await dialog.waitFor({ state: "detached" });
    check(true, "the Log service dialog saves and closes through the keyboard");

    await page.keyboard.press("Escape");
    await page
      .locator("#component-drawer-heading")
      .waitFor({ state: "detached" });
    await expectFocused(
      page,
      tireRow,
      "Escape closes the drawer after the save and restores focus to its row",
    );

    // /history: find the keyboard record, then delete it again.
    await press(page, page.getByRole("link", { name: "History" }));
    await page.waitForURL("**/history");
    await page.getByRole("heading", { name: "History", level: 1 }).waitFor();
    await page.getByText(title).waitFor();
    check(true, "/history shows the record logged by keyboard");

    await press(page, page.getByRole("button", { name: `Delete ${title}` }));
    const deleteDialog = page.getByRole("dialog");
    await deleteDialog.waitFor();
    await keepsFocusInside(page, "inDialog", 8);
    await press(
      page,
      deleteDialog.getByRole("button", { name: "Delete record" }),
    );
    await deleteDialog.waitFor({ state: "detached" });
    await page.getByText(title).waitFor({ state: "detached" });
    check(true, "/history deletes the record through its confirmation dialog");

    // /settings: the interval controls are reachable and visibly focused.
    await press(page, page.getByRole("link", { name: "Settings" }));
    await page.getByRole("heading", { name: "Settings", level: 1 }).waitFor();
    const tiresInterval = page.locator("#interval-tires");
    await tiresInterval.getByLabel("Miles").waitFor();
    await tabTo(page, "Save details", 80);
    // A disabled Save interval is correctly skipped by Tab, so type a value
    // first; this proves the interval row is operable, not just present.
    const intervalMiles = page.locator("#interval-tires-miles");
    await intervalMiles.focus();
    await page.keyboard.type("6000");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    const intervalSave = await activeElement(page);
    check(
      intervalSave?.name === "Save interval",
      "/settings interval controls are reachable and enable their Save button",
    );

    // /costs.
    await press(page, page.getByRole("link", { name: "Costs" }));
    await page.getByRole("heading", { name: "Costs", level: 1 }).waitFor();
    // Costs is read-only, so the page-specific proof is its exposed data: both
    // text-equivalent tables carry a caption the screen reader can name.
    await page
      .getByRole("table", { name: "Spending by category, service records only" })
      .waitFor();
    await page
      .getByRole("table", { name: "Spending by month, last 12 months" })
      .waitFor();
    check(true, "/costs exposes its category and month tables by name");
    await tabTo(page, "Sign out", 20);
    check(true, "/costs keeps the app header operable by keyboard");

    // /paperwork: Add paperwork dialog traps focus and names each row action.
    await press(page, page.getByRole("link", { name: "Paperwork" }));
    await page
      .getByRole("heading", { name: "Paperwork", level: 1 })
      .waitFor();
    await page.getByRole("table").waitFor();
    const insuranceEdit = page.getByRole("button", {
      name: /^Edit Insurance renewal/,
    });
    await insuranceEdit.waitFor();
    check(
      (await insuranceEdit.getAttribute("aria-label"))?.includes("expires") === true,
      "a paperwork action names its renewal's expiry date",
    );

    const addPaperwork = page.getByRole("button", { name: "Add paperwork" });
    await press(page, addPaperwork);
    const paperworkDialog = page.getByRole("dialog");
    await paperworkDialog.waitFor();
    await keepsFocusInside(page, "inDialog", 10);
    await page.keyboard.press("Escape");
    await paperworkDialog.waitFor({ state: "detached" });
    await expectFocused(
      page,
      addPaperwork,
      "Escape closes Add paperwork and restores focus to its trigger",
    );

    log("PASS reviewer path complete by keyboard.");
  } finally {
    await context.close();
    await browser.close();
  }
}

await main();
