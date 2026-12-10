import {
  createRenewal,
  deleteRenewal,
  listRenewals,
  updateRenewal,
  type CreateRenewalRequest,
  type RenewalResponse,
} from "@/lib/api-client";
import { readProblem, type AuthProblem } from "@/features/auth/problem";

export type RenewalResult =
  | { ok: true; renewal: RenewalResponse }
  | { ok: false; status: number; problem: AuthProblem };

export type RenewalMutation =
  | { ok: true }
  | { ok: false; problem: AuthProblem };

const SAVE_FALLBACK = "The renewal could not be saved. Try again.";
const LOAD_FALLBACK = "The paperwork could not be loaded. Try again.";
const DELETE_FALLBACK = "The renewal could not be deleted. Try again.";

/**
 * docs/api.md: GET /renewals returns every renewal soonest expiry first, each
 * with the status the API calculated for today. A failure throws so TanStack
 * Query can retry it and the screen shows one ProblemDetails message.
 */
export async function loadRenewals(): Promise<RenewalResponse[]> {
  const { data, error } = await listRenewals();

  if (!data) {
    throw new Error(readProblem(error, LOAD_FALLBACK).message);
  }

  return data.items;
}

/** docs/api.md: POST /renewals. */
export async function createRenewalRecord(
  input: CreateRenewalRequest,
): Promise<RenewalResult> {
  const { data, error, response } = await createRenewal({ body: input });

  return data
    ? { ok: true, renewal: data }
    : { ok: false, status: response?.status ?? 0, problem: readProblem(error, SAVE_FALLBACK) };
}

/** docs/api.md: PUT /renewals/{id}; validation matches create. */
export async function updateRenewalRecord(
  id: string,
  input: CreateRenewalRequest,
): Promise<RenewalResult> {
  const { data, error, response } = await updateRenewal({
    path: { id },
    body: input,
  });

  return data
    ? { ok: true, renewal: data }
    : { ok: false, status: response?.status ?? 0, problem: readProblem(error, SAVE_FALLBACK) };
}

/**
 * docs/api.md: DELETE answers 204; 404 means the renewal is gone or belongs to
 * another account, which the dialog reports instead of pretending it worked.
 */
export async function deleteRenewalRecord(id: string): Promise<RenewalMutation> {
  const { error, response } = await deleteRenewal({ path: { id } });

  return response?.status === 204
    ? { ok: true }
    : { ok: false, problem: readProblem(error, DELETE_FALLBACK) };
}
