import {
  demoSignIn,
  getCurrentUser,
  login,
  logout,
  registerAccount,
  type AuthUserResponse,
  type RegisterRequest,
} from "@/lib/api-client";
import { readProblem, type AuthProblem } from "./problem";

export type AuthResult =
  | { ok: true; user: AuthUserResponse }
  | { ok: false; status: number; problem: AuthProblem };

const SIGN_IN_FALLBACK = "Invalid email or password.";
const SIGN_UP_FALLBACK = "Check the highlighted fields and try again.";
const DEMO_FALLBACK = "The demo is unavailable right now.";

export async function signIn(email: string, password: string): Promise<AuthResult> {
  const { data, error, response } = await login({ body: { email, password } });

  return data
    ? { ok: true, user: data }
    : { ok: false, status: response?.status ?? 0, problem: readProblem(error, SIGN_IN_FALLBACK) };
}

export async function signUp(input: RegisterRequest): Promise<AuthResult> {
  const { data, error, response } = await registerAccount({ body: input });

  return data
    ? { ok: true, user: data }
    : { ok: false, status: response?.status ?? 0, problem: readProblem(error, SIGN_UP_FALLBACK) };
}

/**
 * docs/api.md: POST /auth/demo signs in as the seeded demo account and returns
 * 404 when demo mode is disabled.
 */
export async function signInAsDemo(): Promise<AuthResult> {
  const { data, error, response } = await demoSignIn();

  if (data) {
    return { ok: true, user: data };
  }

  // A disabled demo returns 404 with a generic title; show a useful message.
  if (response?.status === 404) {
    return { ok: false, status: 404, problem: { message: DEMO_FALLBACK, fieldErrors: {} } };
  }

  return {
    ok: false,
    status: response?.status ?? 0,
    problem: readProblem(error, DEMO_FALLBACK),
  };
}

export async function signOut(): Promise<void> {
  await logout();
}

/**
 * The session check behind route guards. Only a 401 means signed out; a 429
 * from the rate limiter or a network/server failure must not silently look
 * like an expired session, or the user would be bounced to /login.
 */
export type CurrentUserResult =
  | { kind: "signedIn"; user: AuthUserResponse }
  | { kind: "signedOut" }
  | { kind: "error"; message: string };

const SESSION_FALLBACK = "Could not check your session.";

export async function loadCurrentUser(): Promise<CurrentUserResult> {
  const { data, error, response } = await getCurrentUser();

  if (response?.ok === true && data) {
    return { kind: "signedIn", user: data };
  }

  if (response?.status === 401) {
    return { kind: "signedOut" };
  }

  return {
    kind: "error",
    message: readProblem(error, SESSION_FALLBACK).message,
  };
}
