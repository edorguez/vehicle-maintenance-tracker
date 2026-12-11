import type { APIRequestContext, APIResponse } from "@playwright/test";

/**
 * docs/api.md: every unsafe request requires this header. A request without it
 * answers 403, which would look like a test bug rather than a contract change.
 */
export const CSRF = { "X-CSRF": "1" } as const;

export type HealthComponent = {
  key: string;
  name: string;
  status: string | null;
  openIssue: { id: string; note: string } | null;
};

export type Health = {
  summary: Record<string, number>;
  components: HealthComponent[];
};

export type ServiceRecord = {
  id: string;
  title: string;
  componentKeys: string[];
};

export type ServiceRecordPage = {
  items: ServiceRecord[];
  total: number | string;
};

export type CostStats = {
  totalAllTime: number | string;
  totalLast12Months: number | string;
  recordCount: number | string;
};

export type VehicleInput = {
  make: string;
  model: string;
  year: number;
  currentMileage: number;
};

async function expectStatus(
  response: APIResponse,
  expected: number,
  what: string,
): Promise<APIResponse> {
  if (response.status() !== expected) {
    throw new Error(`${what} returned ${response.status()}: ${await response.text()}`);
  }

  return response;
}

/** docs/api.md: POST /auth/demo signs the seeded demo account in, one call. */
export async function signInAsDemo(request: APIRequestContext): Promise<void> {
  await expectStatus(
    await request.post("/api/v1/auth/demo", { headers: CSRF, data: {} }),
    200,
    "POST /auth/demo",
  );
}

/** docs/api.md: registration creates the account, signs it in and returns 201. */
export async function register(
  request: APIRequestContext,
  account: { displayName: string; email: string; password: string },
): Promise<void> {
  await expectStatus(
    await request.post("/api/v1/auth/register", { headers: CSRF, data: account }),
    201,
    "POST /auth/register",
  );
}

/** docs/api.md: POST /vehicle creates the signed-in account's one car. */
export async function createVehicle(
  request: APIRequestContext,
  input: VehicleInput,
): Promise<void> {
  await expectStatus(
    await request.post("/api/v1/vehicle", { headers: CSRF, data: input }),
    201,
    "POST /vehicle",
  );
}

/** Health and renewal status are calculated on read, so this is the source of truth. */
export async function health(request: APIRequestContext): Promise<Health> {
  const response = await expectStatus(
    await request.get("/api/v1/vehicle/health"),
    200,
    "GET /vehicle/health",
  );

  return (await response.json()) as Health;
}

export async function costs(request: APIRequestContext): Promise<CostStats> {
  const response = await expectStatus(
    await request.get("/api/v1/stats/costs"),
    200,
    "GET /stats/costs",
  );

  return (await response.json()) as CostStats;
}

/** The suite never has more records than one page of 100 (docs/api.md limit). */
export async function listRecords(
  request: APIRequestContext,
): Promise<ServiceRecordPage> {
  const response = await expectStatus(
    await request.get("/api/v1/service-records?pageSize=100"),
    200,
    "GET /service-records",
  );

  return (await response.json()) as ServiceRecordPage;
}

/**
 * docs/api.md: DELETE /service-records/{id} answers 204. The caller lists the
 * ids it is about to delete in the same serial worker, so a 404 is a wrong path
 * or ownership rather than a concurrent delete and is reported, not swallowed.
 */
export async function deleteRecord(
  request: APIRequestContext,
  id: string,
): Promise<void> {
  await expectStatus(
    await request.delete(`/api/v1/service-records/${id}`, { headers: CSRF }),
    204,
    `DELETE /service-records/${id}`,
  );
}

/**
 * docs/api.md: DELETE /vehicle/issues/{id} answers 204. A 404 here means the
 * path or the ownership is wrong, not that the issue is gone: the only caller
 * reads the id from a health response in the same serial worker and does not
 * race another delete, so the helper lets a 404 fail loudly.
 */
export async function deleteIssue(
  request: APIRequestContext,
  id: string,
): Promise<void> {
  await expectStatus(
    await request.delete(`/api/v1/vehicle/issues/${id}`, { headers: CSRF }),
    204,
    `DELETE /vehicle/issues/${id}`,
  );
}
