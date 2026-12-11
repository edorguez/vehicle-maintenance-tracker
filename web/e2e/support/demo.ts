import type { APIRequestContext } from "@playwright/test";
import { deleteIssue, deleteRecord, health, listRecords } from "./api";
import { E2E_MARKER } from "./env";

/**
 * The shared demo account is mutable and every run can write to it, so the
 * suite resets its own writes explicitly instead of assuming a pristine demo.
 *
 * `docs/domain.md` makes `docker compose down -v` the only way to restore the
 * seed, and seeding never resurrects a deleted record. This function therefore
 * removes exactly what this suite can have created: service records and problem
 * notes carrying the `[e2e]` marker, including leftovers from a run that was
 * killed before its cleanup.
 *
 * It must run with a signed-in demo session.
 */
export async function resetDemoMutations(
  request: APIRequestContext,
): Promise<string[]> {
  const removed: string[] = [];

  const page = await listRecords(request);

  for (const record of page.items) {
    if (!record.title.startsWith(E2E_MARKER)) {
      continue;
    }

    await deleteRecord(request, record.id);
    removed.push(record.title);
  }

  const current = await health(request);

  for (const component of current.components) {
    const issue = component.openIssue;

    if (issue === null || !issue.note.startsWith(E2E_MARKER)) {
      continue;
    }

    await deleteIssue(request, issue.id);
    removed.push(`${component.key} problem`);
  }

  return removed;
}

/**
 * The reviewer path starts from the red tires and the open suspension problem
 * that `docs/domain.md`'s demo seed guarantees, and SPEC.md says that guarantee
 * holds only on a fresh database volume. Rather than assuming it, check it after
 * resetting this suite's writes and name the documented reset when it fails.
 */
export async function assertDemoSeed(request: APIRequestContext): Promise<void> {
  const current = await health(request);
  const tires = current.components.find((component) => component.key === "tires");
  const tracked = current.components.filter(
    (component) => component.status !== null,
  );

  if (tires?.status !== "Overdue" || tracked.length !== 13) {
    throw new Error(
      "The demo account is not in its seeded state: " +
        `tires is ${tires?.status ?? "missing"} (expected Overdue) and ` +
        `${tracked.length} components are tracked (expected 13). ` +
        "The demo volume has drifted. Reset it with `docker compose down -v` " +
        "and start the stack again (docs/domain.md).",
    );
  }
}
