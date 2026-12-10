/**
 * Reads an RFC 9457 ProblemDetails body from the API. Field errors arrive under
 * `errors` with camelCase keys (docs/api.md), so they can be matched to inputs.
 */
export type FieldErrors = Record<string, string[]>;

export type AuthProblem = {
  message: string;
  fieldErrors: FieldErrors;
};

export function readProblem(body: unknown, fallback: string): AuthProblem {
  const problem = asRecord(body);

  return {
    message: firstString(problem?.detail) ?? firstString(problem?.title) ?? fallback,
    fieldErrors: readFieldErrors(problem?.errors),
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

function firstString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function readFieldErrors(value: unknown): FieldErrors {
  const record = asRecord(value);
  if (!record) {
    return {};
  }

  const fieldErrors: FieldErrors = {};
  for (const [field, messages] of Object.entries(record)) {
    if (!Array.isArray(messages)) {
      continue;
    }

    const strings = messages.filter((message): message is string => typeof message === "string");
    if (strings.length > 0) {
      fieldErrors[field] = strings;
    }
  }

  return fieldErrors;
}
