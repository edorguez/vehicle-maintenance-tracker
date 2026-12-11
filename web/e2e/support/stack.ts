import { execFileSync } from "node:child_process";
import path from "node:path";
import { API_READY_URL } from "./env";

/**
 * `pnpm -C web e2e` runs from web/, and compose.yaml lives at the repository
 * root (SPEC.md > Project structure).
 */
const composeFile =
  process.env.E2E_COMPOSE_FILE ?? path.resolve(process.cwd(), "..", "compose.yaml");

const READY_TIMEOUT_MS = 90_000;
const READY_INTERVAL_MS = 1_000;

async function apiReady(): Promise<boolean> {
  try {
    const response = await fetch(API_READY_URL);
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * US-2 / CONSTRAINTS.md: the session must survive an API restart. Compose
 * restarts only the API container: the database volume and the Data Protection
 * key volume stay, so the cookie stays valid if the product is correct.
 *
 * The command is explicit rather than a helper endpoint; the suite tests the
 * stack a reviewer runs (`docker compose up`), never a test-only API.
 */
export async function restartApi(): Promise<void> {
  execFileSync(
    "docker",
    ["compose", "--file", composeFile, "restart", "api"],
    { stdio: "inherit" },
  );

  const deadline = Date.now() + READY_TIMEOUT_MS;

  while (Date.now() < deadline) {
    if (await apiReady()) {
      return;
    }

    await new Promise((resolve) => setTimeout(resolve, READY_INTERVAL_MS));
  }

  throw new Error(
    `The API did not become ready at ${API_READY_URL} within ${READY_TIMEOUT_MS / 1000}s ` +
      `after restarting the compose stack in ${composeFile}.`,
  );
}
