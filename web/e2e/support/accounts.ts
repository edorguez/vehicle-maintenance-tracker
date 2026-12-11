import { randomUUID } from "node:crypto";
import { E2E_PASSWORD } from "./env";

export type TestAccount = {
  displayName: string;
  email: string;
  password: string;
};

/**
 * Isolated state (SPEC.md testing strategy): every registration uses a fresh
 * email, so two runs of the suite, or a rerun after a failure, can never collide
 * on an existing account or inherit its car and history.
 */
export function uniqueAccount(label: string): TestAccount {
  return {
    displayName: `E2E ${label}`,
    email: `e2e-${label}-${randomUUID()}@example.com`,
    password: E2E_PASSWORD,
  };
}
