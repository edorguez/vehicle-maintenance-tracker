import {
  createServiceRecord,
  deleteServiceRecord,
  getCatalog,
  listServiceRecords,
  updateServiceRecord,
  type CatalogComponentResponse,
  type CreateServiceRecordRequest,
  type ServiceRecordResponse,
} from "@/lib/api-client";
import { readProblem, type AuthProblem } from "@/features/auth/problem";
import { PAGE_SIZE, type HistoryFilters } from "./filters";

export type RecordResult =
  | { ok: true; record: ServiceRecordResponse }
  | { ok: false; status: number; problem: AuthProblem };

export type RecordMutation =
  | { ok: true }
  | { ok: false; problem: AuthProblem };

/** docs/api.md: `ServiceRecordPage`; numeric fields arrive as numbers or strings. */
export type RecordPage = {
  items: ServiceRecordResponse[];
  page: number | string;
  pageSize: number | string;
  total: number | string;
};

const SAVE_FALLBACK = "The service record could not be saved. Try again.";
const LOAD_FALLBACK = "The history could not be loaded. Try again.";
const DELETE_FALLBACK = "The record could not be deleted. Try again.";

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

/**
 * docs/api.md: GET /service-records takes the filters and pages newest first.
 * Only values the user actually set are sent, so the API sees its own defaults.
 * A failure throws so TanStack Query can retry it and expose one message.
 */
export async function loadRecords(filters: HistoryFilters): Promise<RecordPage> {
  const query: Record<string, string | number> = {
    page: filters.page,
    pageSize: PAGE_SIZE,
  };

  if (filters.component !== "") query.component = filters.component;
  if (filters.category !== "") query.category = filters.category;
  if (filters.from !== "") query.from = filters.from;
  if (filters.to !== "") query.to = filters.to;

  const { data, error } = await listServiceRecords({ query });

  if (!data) {
    throw new Error(readProblem(error, LOAD_FALLBACK).message);
  }

  return data;
}

/**
 * docs/api.md: DELETE answers 204; 404 means the record is gone or belongs to
 * another account, which the dialog reports instead of pretending it worked.
 */
export async function deleteRecord(id: string): Promise<RecordMutation> {
  const { error, response } = await deleteServiceRecord({ path: { id } });

  return response?.status === 204
    ? { ok: true }
    : { ok: false, problem: readProblem(error, DELETE_FALLBACK) };
}
