/**
 * The running stack's entry point. `pnpm -C web e2e` needs `docker compose up`
 * (SPEC.md > Commands); the global setup fails with that instruction when the
 * stack is not answering.
 */
export const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

/** Compose publishes the API on 127.0.0.1:8080 (SPEC.md > Docker requirements). */
export const API_READY_URL =
  process.env.E2E_API_READY_URL ?? "http://localhost:8080/health/ready";

/**
 * Every service record and problem note this suite writes begins with this
 * marker. An interrupted run can then be found and deleted from the shared demo
 * account instead of being assumed gone (SPEC.md testing strategy: repeated E2E
 * runs use unique accounts and reset state).
 */
export const E2E_MARKER = "[e2e]";

/** Meets the documented policy: 8+ characters, upper, lower, digit and symbol. */
export const E2E_PASSWORD = "E2e!2345";
