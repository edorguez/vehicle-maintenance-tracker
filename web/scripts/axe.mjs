#!/usr/bin/env node
/**
 * Accessibility audit for every route plus the component drawer and the
 * Log service dialog (DESIGN.md, CONSTRAINTS.md).
 *
 * Runs against a started stack: `docker compose up` or `pnpm dev` with the API
 * publishing on 8080. Pass BASE_URL to point elsewhere.
 *
 * Fails on any serious or critical axe violation. Moderate and minor findings
 * are reported but do not fail the run, because the quality bar in
 * CONSTRAINTS.md is "no serious or critical violations".
 */

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "@playwright/test";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const REPORT_DIR = path.join(process.cwd(), "artifacts", "a11y");
const SERIOUS = new Set(["serious", "critical"]);

function log(message) {
  process.stdout.write(`${message}\n`);
}

function scanLabel(name) {
  return name.padEnd(26);
}

/**
 * Ensures a signed-in account without a car so /onboarding can be audited.
 * The account is reused across runs: register once, then sign in, so repeated
 * audits do not leave a trail of test users in the local database.
 */
async function signInForOnboarding(page) {
  const email = process.env.AXE_EMAIL ?? "axe-audit@example.com";
  const password = process.env.AXE_PASSWORD ?? "Axe!2345";
  const headers = { "X-CSRF": "1" };
  const registerUrl = new URL("/api/v1/auth/register", BASE_URL).toString();
  const loginUrl = new URL("/api/v1/auth/login", BASE_URL).toString();

  let response = await page.request.post(registerUrl, {
    headers,
    data: { displayName: "Axe Audit", email, password },
  });

  if (response.status() === 409) {
    response = await page.request.post(loginUrl, {
      headers,
      data: { email, password },
    });
  }

  if (!response.ok()) {
    throw new Error(
      `Could not sign in the axe account (${response.status()}). Reset demo state with docker compose down -v or set AXE_EMAIL/AXE_PASSWORD.`,
    );
  }

  await page.goto(new URL("/onboarding", BASE_URL).toString(), {
    waitUntil: "domcontentloaded",
  });
  await page.getByRole("heading", { name: "Add your car" }).waitFor();
}

async function signInAsDemo(page) {
  await page.goto(new URL("/login", BASE_URL).toString(), {
    waitUntil: "domcontentloaded",
  });
  await page.getByRole("button", { name: "Explore demo" }).click();
  await page.waitForURL("**/garage", { timeout: 20_000 });
  await page.getByRole("heading", { name: "Garage" }).waitFor();
  // The health query must land before the panel, rail and car exist.
  await page.getByRole("button", { name: /Tires and wheels/ }).first().waitFor();
}

async function waitForRoute(page, route) {
  const heading = {
    "/garage": "Garage",
    "/history": "History",
    "/costs": "Costs",
    "/paperwork": "Paperwork",
    "/settings": "Settings",
  }[route];

  await page.goto(new URL(route, BASE_URL).toString(), {
    waitUntil: "domcontentloaded",
  });
  await page.getByRole("heading", { name: heading, level: 1 }).waitFor();

  if (route === "/garage") {
    await page.getByRole("button", { name: /Tires and wheels/ }).first().waitFor();
  }

  if (route === "/history") {
    // The timeline or its empty state, not the loading text.
    await page.waitForFunction(
      () => !document.body.textContent?.includes("Loading history…"),
      undefined,
      { timeout: 15_000 },
    );
  }

  if (route === "/costs") {
    await page.getByRole("heading", { name: "Totals" }).waitFor();
  }

  if (route === "/paperwork") {
    await page.waitForFunction(
      () => !document.body.textContent?.includes("Loading paperwork…"),
      undefined,
      { timeout: 15_000 },
    );
  }

  if (route === "/settings") {
    await page.getByRole("heading", { name: "Service intervals" }).waitFor();
    await page.waitForFunction(
      () => !document.body.textContent?.includes("Loading service intervals…"),
      undefined,
      { timeout: 15_000 },
    );
  }
}

async function analyse(page, name, results) {
  const outcome = await new AxeBuilder({ page }).analyze();
  const blocking = outcome.violations.filter((violation) =>
    SERIOUS.has(violation.impact ?? ""),
  );

  for (const violation of outcome.violations) {
    const severity = SERIOUS.has(violation.impact ?? "") ? "FAIL" : "warn";
    log(
      `${scanLabel(name)}${severity} ${violation.impact} ${violation.id} — ${violation.nodes.length} node(s)`,
    );
    for (const node of violation.nodes) {
      log(`  ${node.target.join(" ")}`);
    }
  }

  const summary = {
    name,
    url: page.url(),
    violations: outcome.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      nodes: violation.nodes.map((node) => ({
        target: node.target,
        html: node.html,
        failureSummary: node.failureSummary,
      })),
    })),
  };
  results.push(summary);

  log(
    `${scanLabel(name)}${blocking.length === 0 ? "pass" : "BLOCKED"} (${outcome.violations.length} total, ${blocking.length} serious/critical)`,
  );

  return blocking.length;
}

async function main() {
  await mkdir(REPORT_DIR, { recursive: true });

  const browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL ?? "chrome",
  });
  const results = [];
  let blocking = 0;

  try {
    // Public routes.
    const publicContext = await browser.newContext({
      reducedMotion: "reduce",
      viewport: { width: 1440, height: 900 },
    });
    const publicPage = await publicContext.newPage();

    await publicPage.goto(new URL("/login", BASE_URL).toString(), {
      waitUntil: "domcontentloaded",
    });
    await publicPage.getByRole("heading", { name: "Sign in" }).waitFor();
    blocking += await analyse(publicPage, "/login", results);

    await publicPage.goto(new URL("/register", BASE_URL).toString(), {
      waitUntil: "domcontentloaded",
    });
    await publicPage.getByRole("heading", { name: "Create an account" }).waitFor();
    blocking += await analyse(publicPage, "/register", results);

    await signInForOnboarding(publicPage);
    blocking += await analyse(publicPage, "/onboarding", results);

    // The same public screens at the narrow breakpoint, where the login scene
    // reorders the car below the form.
    await publicPage.setViewportSize({ width: 390, height: 844 });
    await publicPage.goto(new URL("/login", BASE_URL).toString(), {
      waitUntil: "domcontentloaded",
    });
    await publicPage.getByRole("heading", { name: "Sign in" }).waitFor();
    blocking += await analyse(publicPage, "/login @390", results);

    await publicPage.goto(new URL("/register", BASE_URL).toString(), {
      waitUntil: "domcontentloaded",
    });
    await publicPage.getByRole("heading", { name: "Create an account" }).waitFor();
    blocking += await analyse(publicPage, "/register @390", results);

    await publicPage.goto(new URL("/onboarding", BASE_URL).toString(), {
      waitUntil: "domcontentloaded",
    });
    await publicPage.getByRole("heading", { name: "Add your car" }).waitFor();
    blocking += await analyse(publicPage, "/onboarding @390", results);
    await publicContext.close();

    // Signed-in routes, drawer and dialogs.
    const appContext = await browser.newContext({
      reducedMotion: "reduce",
      viewport: { width: 1440, height: 900 },
    });
    const page = await appContext.newPage();

    await signInAsDemo(page);

    for (const route of ["/garage", "/history", "/costs", "/paperwork", "/settings"]) {
      await waitForRoute(page, route);
      blocking += await analyse(page, route, results);
    }

    // The component drawer is a critical overlay.
    await waitForRoute(page, "/garage");
    await page
      .getByRole("button", { name: /Tires and wheels/ })
      .first()
      .click();
    await page.locator("#component-drawer-heading").waitFor();
    blocking += await analyse(page, "/garage drawer", results);

    await page.getByRole("button", { name: "Close component details" }).click();
    await page.locator("#component-drawer-heading").waitFor({ state: "detached" });

    // The log-service dialog is a critical overlay.
    await page.getByRole("button", { name: "Log service" }).first().click();
    await page.getByRole("dialog").waitFor();
    await page.getByRole("heading", { name: "Log service" }).waitFor();
    blocking += await analyse(page, "/garage log service", results);
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "detached" });

    // The same signed-in screens at 390 px: the header wraps, the drawer becomes
    // a bottom sheet and Paperwork turns its table into labelled blocks.
    await page.setViewportSize({ width: 390, height: 844 });

    for (const route of ["/garage", "/history", "/costs", "/paperwork", "/settings"]) {
      await waitForRoute(page, route);
      blocking += await analyse(page, `${route} @390`, results);
    }

    await waitForRoute(page, "/garage");
    await page
      .getByRole("button", { name: /Tires and wheels/ })
      .first()
      .click();
    await page.locator("#component-drawer-heading").waitFor();
    blocking += await analyse(page, "/garage drawer @390", results);

    await page.getByRole("button", { name: "Close component details" }).click();
    await page.locator("#component-drawer-heading").waitFor({ state: "detached" });

    await page.getByRole("button", { name: "Log service" }).first().click();
    await page.getByRole("dialog").waitFor();
    blocking += await analyse(page, "/garage log service @390", results);

    await appContext.close();
  } finally {
    await browser.close();
  }

  const reportPath = path.join(REPORT_DIR, "axe.json");
  await writeFile(
    reportPath,
    `${JSON.stringify({ baseUrl: BASE_URL, generatedAt: new Date().toISOString(), results }, null, 2)}\n`,
  );

  log(`Report: ${reportPath}`);

  if (blocking > 0) {
    log(`FAIL: ${blocking} serious or critical violation(s).`);
    process.exitCode = 1;
    return;
  }

  log("PASS: no serious or critical axe violations.");
}

await main();
