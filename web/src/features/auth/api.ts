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

/**
 * Clears the server session. Returns false when the call did not reach a
 * signed-out state (for example a 429 from the rate limiter or a network
 * failure), so the shell does not drop the user's local state while the
 * HttpOnly cookie is still valid.
 */
export async function signOut(): Promise<boolean> {
  try {
    const { response } = await logout();
    return response?.ok === true || response?.status === 401;
  } catch {
    return false;
  }
}

export type SessionState =
  | { status: "signed-in"; user: AuthUserResponse }
  | { status: "signed-out" }
  | { status: "unavailable" };

/**
 * The session check used by signed-in routes. Only 401 means signed out: a 429
 * or a 5xx must not look like an expired cookie and bounce the user to /login.
 */
export async function loadSession(): Promise<SessionState> {
  const { data, response } = await getCurrentUser();

  if (response?.status === 200 && data) {
    return { status: "signed-in", user: data };
  }

  return response?.status === 401
    ? { status: "signed-out" }
    : { status: "unavailable" };
}
