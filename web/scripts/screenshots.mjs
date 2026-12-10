#!/usr/bin/env node
/**
 * Responsive evidence for Task 28: 390, 900 and 1440 px.
 *
 * For every reviewer-path route it fails when the page scrolls horizontally and
 * writes a full-page screenshot. The garage drawer and the Log service dialog
 * are captured as well, because they are the critical overlays on the path.
 *
 * Needs the stack running (compose or `pnpm dev` plus the API).
 */

import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const REPORT_DIR = path.join(process.cwd(), "artifacts", "a11y", "screens");
const WIDTHS = [
  { width: 390, height: 844 },
  { width: 900, height: 900 },
  { width: 1440, height: 900 },
];

const ROUTES = [
  { route: "/login", heading: "Sign in" },
  { route: "/register", heading: "Create an account" },
  { route: "/garage", heading: "Garage" },
  { route: "/history", heading: "History" },
  { route: "/settings", heading: "Settings" },
  { route: "/costs", heading: "Costs" },
  { route: "/paperwork", heading: "Paperwork" },
];

function log(message) {
  process.stdout.write(`${message}\n`);
}

/** The Identity cookie from a sign-in response, ready for a browser context. */
function identityCookie(response) {
  return response.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .find((value) => value.startsWith(".AspNetCore.Identity.Application="));
}

async function demoCookie() {
  const response = await fetch(new URL("/api/v1/auth/demo", BASE_URL), {
    method: "POST",
    headers: { "X-CSRF": "1" },
  });

  if (!response.ok) {
    throw new Error(`Demo sign-in failed with ${response.status}.`);
  }

  const cookie = identityCookie(response);

  if (!cookie) {
    throw new Error("Demo sign-in did not return the Identity cookie.");
  }

  return cookie;
}

/**
 * Signs in the same account-free vehicle state the axe audit uses, so
 * /onboarding can be measured at every width without onboarding a car.
 */
async function onboardingCookie() {
  const email = process.env.AXE_EMAIL ?? "axe-audit@example.com";
  const password = process.env.AXE_PASSWORD ?? "Axe!2345";
  const headers = { "X-CSRF": "1" };
  const registerUrl = new URL("/api/v1/auth/register", BASE_URL).toString();
  const loginUrl = new URL("/api/v1/auth/login", BASE_URL).toString();

  let response = await fetch(registerUrl, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ displayName: "Axe Audit", email, password }),
  });

  if (response.status === 409) {
    response = await fetch(loginUrl, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
  }

  if (!response.ok) {
    throw new Error(
      `Could not sign in the onboarding account (${response.status}).`,
    );
  }

  const cookie = identityCookie(response);

  if (!cookie) {
    throw new Error("Onboarding sign-in did not return the Identity cookie.");
  }

  return cookie;
}

/** Finds the widest offending elements when the page overflows its viewport. */
async function overflowReport(page) {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const offenders = [...document.querySelectorAll("body *")]
      .map((element) => {
        const box = element.getBoundingClientRect();
        return { element, box };
      })
      .filter(({ box }) => box.right > width + 1 || box.left < -1)
      .slice(0, 5)
      .map(({ element, box }) => {
        const tag = element.tagName.toLowerCase();
        const id = element.id ? `#${element.id}` : "";
        const className =
          typeof element.className === "string" && element.className.length > 0
            ? `.${element.className.trim().split(/\s+/).slice(0, 3).join(".")}`
            : "";
        return `${tag}${id}${className} left=${Math.round(box.left)} right=${Math.round(box.right)}`;
      });

    return {
      clientWidth: width,
      scrollWidth: document.documentElement.scrollWidth,
      offenders,
    };
  });
}

async function screenshot(page, label) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: path.join(REPORT_DIR, `${label}.png`),
    fullPage: true,
  });
}

async function main() {
  await mkdir(REPORT_DIR, { recursive: true });

  const cookie = await demoCookie();
  const [cookieName, cookieValue] = cookie.split("=");
  const noCarCookie = await onboardingCookie();
  const [noCarName, noCarValue] = noCarCookie.split("=");
  const base = new URL(BASE_URL);
  const browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL ?? "chrome",
  });
  const failures = [];
  let checks = 0;

  try {
    for (const viewport of WIDTHS) {
      const context = await browser.newContext({ viewport, reducedMotion: "reduce" });
      await context.addCookies([
        {
          name: cookieName,
          value: cookieValue,
          domain: base.hostname,
          path: "/",
        },
      ]);
      const page = await context.newPage();

      for (const { route, heading } of ROUTES) {
        await page.goto(new URL(route, BASE_URL).toString(), {
          waitUntil: "domcontentloaded",
        });
        await page.getByRole("heading", { name: heading, level: 1 }).waitFor();

        if (route === "/garage") {
          await page
            .getByRole("button", { name: /Tires and wheels/ })
            .first()
            .waitFor();
        }

        if (route === "/history") {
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
          await page.waitForFunction(
            () => !document.body.textContent?.includes("Loading service intervals…"),
            undefined,
            { timeout: 15_000 },
          );
        }

        const result = await overflowReport(page);
        checks += 1;

        if (result.scrollWidth > result.clientWidth) {
          failures.push(
            `${viewport.width}px ${route}: scrollWidth ${result.scrollWidth} > ${result.clientWidth}${
              result.offenders.length > 0 ? ` — ${result.offenders.join("; ")}` : ""
            }`,
          );
          log(`${String(viewport.width).padStart(4)} ${route.padEnd(12)} FAIL horizontal scroll`);
        } else {
          log(`${String(viewport.width).padStart(4)} ${route.padEnd(12)} pass (${result.clientWidth}px wide)`);
        }

        // The narrow layout changes the table elements' display, which drops
        // their implicit roles in Chrome and Firefox. The explicit roles must
        // survive, or a screen-reader user loses the row/header association.
        if (route === "/paperwork" && viewport.width < 640) {
          const roles = await page.evaluate(() => ({
            table: document.querySelectorAll('[role="table"]').length,
            rows: document.querySelectorAll('[role="row"]').length,
            rowHeaders: document.querySelectorAll('[role="rowheader"]').length,
            cells: document.querySelectorAll('[role="cell"]').length,
          }));

          if (roles.table !== 1 || roles.rows < 1 || roles.rowHeaders < 1 || roles.cells < 5) {
            failures.push(
              `${viewport.width}px /paperwork lost table semantics: ${JSON.stringify(roles)}`,
            );
            log(`${String(viewport.width).padStart(4)} paperwork    FAIL table semantics`);
          } else {
            log(
              `${String(viewport.width).padStart(4)} paperwork    pass table semantics (${roles.rows} rows, ${roles.cells} cells)`,
            );
          }
        }

        await screenshot(page, `${viewport.width}${route.replace("/", "-")}`);
      }

      // Critical overlays: the component drawer and the log-service dialog.
      await page.goto(new URL("/garage", BASE_URL).toString(), {
        waitUntil: "domcontentloaded",
      });
      await page
        .getByRole("button", { name: /Tires and wheels/ })
        .first()
        .waitFor();
      await page
        .getByRole("button", { name: /Tires and wheels/ })
        .first()
        .click();
      await page.locator("#component-drawer-heading").waitFor();
      const drawer = await overflowReport(page);
      checks += 1;

      if (drawer.scrollWidth > drawer.clientWidth) {
        failures.push(
          `${viewport.width}px drawer: scrollWidth ${drawer.scrollWidth} > ${drawer.clientWidth}`,
        );
        log(`${String(viewport.width).padStart(4)} drawer       FAIL horizontal scroll`);
      } else {
        log(`${String(viewport.width).padStart(4)} drawer       pass`);
      }

      await screenshot(page, `${viewport.width}-garage-drawer`);

      await page.getByRole("button", { name: "Close component details" }).click();
      await page.getByRole("button", { name: "Log service" }).first().click();
      await page.getByRole("dialog").waitFor();
      const dialog = await overflowReport(page);
      checks += 1;

      if (dialog.scrollWidth > dialog.clientWidth) {
        failures.push(
          `${viewport.width}px log service: scrollWidth ${dialog.scrollWidth} > ${dialog.clientWidth}`,
        );
        log(`${String(viewport.width).padStart(4)} log service  FAIL horizontal scroll`);
      } else {
        log(`${String(viewport.width).padStart(4)} log service  pass`);
      }

      await screenshot(page, `${viewport.width}-log-service`);
      await context.close();

      // /onboarding only exists for an account without a car, so it uses the
      // same no-car session the axe audit signs in as.
      const onboardingContext = await browser.newContext({
        viewport,
        reducedMotion: "reduce",
      });
      await onboardingContext.addCookies([
        {
          name: noCarName,
          value: noCarValue,
          domain: base.hostname,
          path: "/",
        },
      ]);
      const onboardingPage = await onboardingContext.newPage();
      await onboardingPage.goto(new URL("/onboarding", BASE_URL).toString(), {
        waitUntil: "domcontentloaded",
      });
      await onboardingPage
        .getByRole("heading", { name: "Add your car", level: 1 })
        .waitFor();
      const onboarding = await overflowReport(onboardingPage);
      checks += 1;

      if (onboarding.scrollWidth > onboarding.clientWidth) {
        failures.push(
          `${viewport.width}px /onboarding: scrollWidth ${onboarding.scrollWidth} > ${onboarding.clientWidth}`,
        );
        log(`${String(viewport.width).padStart(4)} /onboarding  FAIL horizontal scroll`);
      } else {
        log(`${String(viewport.width).padStart(4)} /onboarding  pass (${onboarding.clientWidth}px wide)`);
      }

      await screenshot(onboardingPage, `${viewport.width}-onboarding`);
      await onboardingContext.close();
    }
  } finally {
    await browser.close();
  }

  log(`Screenshots: ${REPORT_DIR}`);

  if (failures.length > 0) {
    for (const failure of failures) {
      log(`FAIL ${failure}`);
    }
    process.exitCode = 1;
    return;
  }

  log(`PASS: no horizontal scroll across ${checks} checks at 390, 900 and 1440 px.`);
}

await main();
