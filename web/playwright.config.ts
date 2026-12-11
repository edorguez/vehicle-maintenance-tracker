import { defineConfig, devices } from "@playwright/test";

/**
 * SPEC.md > Testing strategy: the E2E layer is driven through the component
 * list, never the 3D canvas, with `reducedMotion: 'reduce'` so the entrance and
 * the "service saved" moment settle into their finished state.
 *
 * One worker, no retries, no parallelism: the API keeps a process-wide auth
 * budget (`AuthRateLimitingOptions.GlobalPermitLimit`, 120 per minute) that every
 * session on the stack shares, and all of these specs use the same demo account.
 * Parallel workers would spend that budget together and turn a real failure into
 * a 429; a retry would hide the same coupling instead of fixing it.
 */
export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  outputDir: "test-results",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    reducedMotion: "reduce",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
