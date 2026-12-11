import { request, type APIResponse } from "@playwright/test";
import { API_READY_URL, BASE_URL } from "./support/env";

const START_HINT =
  "The compose stack is not answering. Start it with `docker compose up --build --detach --wait` " +
  "(SPEC.md > Commands) or point E2E_BASE_URL / E2E_API_READY_URL at a running stack.";

/**
 * SPEC.md: `pnpm -C web e2e` runs against the compose stack, not a server the
 * test suite starts. Fail once, with the command to run, instead of letting
 * every spec time out on a page that never loads.
 */
export default async function globalSetup(): Promise<void> {
  const context = await request.newContext({ baseURL: BASE_URL });

  try {
    let ready: APIResponse;

    try {
      ready = await context.get(API_READY_URL);
    } catch {
      throw new Error(START_HINT);
    }

    if (!ready.ok()) {
      throw new Error(`${START_HINT} (${API_READY_URL} returned ${ready.status()})`);
    }

    const status = await context.get("/api/v1/status");

    if (!status.ok()) {
      throw new Error(
        `${START_HINT} (GET ${BASE_URL}/api/v1/status returned ${status.status()})`,
      );
    }
  } finally {
    await context.dispose();
  }
}
