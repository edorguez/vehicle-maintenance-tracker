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

const SEEDED_SUMMARY = {
  good: 7,
  dueSoon: 2,
  overdue: 2,
  needsRepair: 1,
  noData: 1,
} as const;

/**
 * docs/domain.md "Demo seed" and docs/api.md: on a fresh volume the demo account
 * shows exactly good 7 / dueSoon 2 / overdue 2 / needsRepair 1 / noData 1 (the
 * counts sum to the 13 tracked components), and SPEC.md says that guarantee only
 * holds on a fresh database volume. The reviewer path relies on the seeded
 * suspension issue and the red tires, so the whole documented summary is checked
 * after resetting this suite's writes, never assumed.
 */
export async function assertDemoSeed(request: APIRequestContext): Promise<void> {
  const current = await health(request);
  const actual = Object.entries(SEEDED_SUMMARY).map(([status, expected]) => {
    const value = current.summary[status] ?? "missing";
    return `${status}=${value} (expected ${expected})`;
  });
  const matches = Object.entries(SEEDED_SUMMARY).every(
    ([status, expected]) => current.summary[status] === expected,
  );

  if (!matches) {
    throw new Error(
      `The demo account is not in its seeded state: ${actual.join(", ")}. ` +
        "The demo volume has drifted. Reset it with `docker compose down -v` " +
        "and start the stack again (docs/domain.md).",
    );
  }
}
