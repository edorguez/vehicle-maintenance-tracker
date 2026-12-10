import {
  deleteComponentIssue,
  reportComponentIssue,
  type IssueResponse,
} from "@/lib/api-client";
import { readProblem, type AuthProblem } from "@/features/auth/problem";

/**
 * docs/api.md: POST /vehicle/components/{key}/issues records the problem and
 * the UTC server day; only tracked components accept it and a second open issue
 * is 409. The note is 1–1000 characters (docs/domain.md).
 */
export type IssueResult =
  | { ok: true; issue: IssueResponse }
  | { ok: false; problem: AuthProblem };

export type IssueMutation =
  | { ok: true }
  | { ok: false; problem: AuthProblem };

const REPORT_FALLBACK = "The problem could not be reported. Try again.";
const DELETE_FALLBACK = "The problem report could not be deleted. Try again.";

export async function reportProblem(key: string, note: string): Promise<IssueResult> {
  const { data, error } = await reportComponentIssue({
    path: { key },
    body: { note },
  });

  return data
    ? { ok: true, issue: data }
    : { ok: false, problem: readProblem(error, REPORT_FALLBACK) };
}

/**
 * docs/api.md: DELETE /vehicle/issues/{id} answers 204. Health is calculated on
 * read, so the component returns to its service-derived status on the next
 * health read; the caller invalidates that query.
 */
export async function deleteProblem(id: string): Promise<IssueMutation> {
  const { error, response } = await deleteComponentIssue({ path: { id } });

  return response?.status === 204
    ? { ok: true }
    : { ok: false, problem: readProblem(error, DELETE_FALLBACK) };
}
