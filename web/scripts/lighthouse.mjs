#!/usr/bin/env node
/**
 * Lighthouse accessibility score for /login and /history (CONSTRAINTS.md).
 *
 * /history is behind the session cookie, so this script signs in through the
 * running web app's proxy, then hands Lighthouse the cookie as an extra header.
 * The run itself is the pinned Lighthouse CLI, so the tooling versions are
 * exactly the pinned npm dependency.
 *
 * Fails below the 95 accessibility score the quality bar requires.
 */

import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const REPORT_DIR = path.join(process.cwd(), "artifacts", "a11y");
const THRESHOLD = 95;

function log(message) {
  process.stdout.write(`${message}\n`);
}

/** Sign in as the demo account and return the Identity cookie for requests. */
async function demoCookie() {
  const response = await fetch(new URL("/api/v1/auth/demo", BASE_URL), {
    method: "POST",
    headers: { "X-CSRF": "1" },
  });

  if (!response.ok) {
    throw new Error(
      `Demo sign-in failed with ${response.status}. Is the stack running with Demo__Enabled=true?`,
    );
  }

  const cookie = response.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .find((value) => value.startsWith(".AspNetCore.Identity.Application="));

  if (!cookie) {
    throw new Error("The demo sign-in response did not set the Identity cookie.");
  }

  return cookie;
}

function runLighthouse(url, outputPath, cookie) {
  const lhPath = require.resolve("lighthouse/cli/index.js");
  const args = [
    lhPath,
    url,
    "--only-categories=accessibility",
    "--output=json",
    "--output=html",
    `--output-path=${outputPath}`,
    "--chrome-flags=--headless=new",
    "--quiet",
  ];

  if (cookie) {
    args.push("--extra-headers", JSON.stringify({ Cookie: cookie }));
  }

  execFileSync(process.execPath, args, { stdio: "inherit" });
}

async function scoreFor(name, url, cookie) {
  const outputPath = path.join(REPORT_DIR, `lighthouse-${name}`);
  runLighthouse(url, outputPath, cookie);

  const report = JSON.parse(await readFile(`${outputPath}.report.json`, "utf8"));
  const score = Math.round(report.categories.accessibility.score * 100);
  const finalUrl = report.finalDisplayedUrl ?? url;
  const redirectedToLogin =
    name !== "login" && new URL(finalUrl).pathname === "/login";

  if (redirectedToLogin) {
    throw new Error(
      `${name}: Lighthouse ended on /login, so the session cookie did not apply.`,
    );
  }

  log(
    `${name.padEnd(8)} ${String(score).padStart(3)}  ${finalUrl}  (threshold ${THRESHOLD})`,
  );

  return score;
}

async function main() {
  await mkdir(REPORT_DIR, { recursive: true });

  const cookie = await demoCookie();
  const login = await scoreFor("login", new URL("/login", BASE_URL).toString(), null);
  const history = await scoreFor(
    "history",
    new URL("/history", BASE_URL).toString(),
    cookie,
  );

  await writeFile(
    path.join(REPORT_DIR, "lighthouse-scores.json"),
    `${JSON.stringify({ baseUrl: BASE_URL, threshold: THRESHOLD, login, history }, null, 2)}\n`,
  );

  if (login < THRESHOLD || history < THRESHOLD) {
    log(`FAIL: accessibility score below ${THRESHOLD}.`);
    process.exitCode = 1;
    return;
  }

  log(`PASS: login and history are at or above ${THRESHOLD}.`);
}

await main();
