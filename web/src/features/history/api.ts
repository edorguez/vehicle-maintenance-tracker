import {
  createServiceRecord,
  getCatalog,
  updateServiceRecord,
  type CatalogComponentResponse,
  type CreateServiceRecordRequest,
  type ServiceRecordResponse,
} from "@/lib/api-client";
import { readProblem, type AuthProblem } from "@/features/auth/problem";

export type RecordResult =
  | { ok: true; record: ServiceRecordResponse }
  | { ok: false; status: number; problem: AuthProblem };

const SAVE_FALLBACK = "The service record could not be saved. Try again.";

/** docs/api.md: POST /service-records. */
export async function createRecord(
  input: CreateServiceRecordRequest,
): Promise<RecordResult> {
  const { data, error, response } = await createServiceRecord({ body: input });

  return data
    ? { ok: true, record: data }
    : { ok: false, status: response?.status ?? 0, problem: readProblem(error, SAVE_FALLBACK) };
}

/** docs/api.md: PUT /service-records/{id}; validation matches create. */
export async function updateRecord(
  id: string,
  input: CreateServiceRecordRequest,
): Promise<RecordResult> {
  const { data, error, response } = await updateServiceRecord({
    path: { id },
    body: input,
  });

  return data
    ? { ok: true, record: data }
    : { ok: false, status: response?.status ?? 0, problem: readProblem(error, SAVE_FALLBACK) };
}

/** GET /catalog is fixed for the life of the build (docs/domain.md). */
export async function loadCatalog(): Promise<CatalogComponentResponse[]> {
  const { data } = await getCatalog();

  if (!data) {
    throw new Error("The component catalog could not be loaded.");
  }

  return data.items;
}
