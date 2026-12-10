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
  { route: "/garage", heading: "Garage" },
  { route: "/history", heading: "History" },
  { route: "/settings", heading: "Settings" },
  { route: "/costs", heading: "Costs" },
  { route: "/paperwork", heading: "Paperwork" },
];

function log(message) {
  process.stdout.write(`${message}\n`);
}

async function demoCookie() {
  const response = await fetch(new URL("/api/v1/auth/demo", BASE_URL), {
    method: "POST",
    headers: { "X-CSRF": "1" },
  });

  if (!response.ok) {
    throw new Error(`Demo sign-in failed with ${response.status}.`);
  }

  const raw = response.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .find((value) => value.startsWith(".AspNetCore.Identity.Application="));

  if (!raw) {
    throw new Error("Demo sign-in did not return the Identity cookie.");
  }

  return raw;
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
