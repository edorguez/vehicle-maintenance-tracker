import { NextResponse, type NextRequest } from "next/server";

/**
 * docs/api.md: the auth cookie is HttpOnly, so the browser cannot read it; the
 * proxy checks that it exists and lets the page confirm the session with
 * GET /auth/me. Signed-out visitors are sent to /login (Task 8).
 */
export const AUTH_COOKIE_NAME = ".AspNetCore.Identity.Application";

export function proxy(request: NextRequest) {
  if (request.cookies.has(AUTH_COOKIE_NAME)) {
    return NextResponse.next();
  }

  return NextResponse.redirect(new URL("/login", request.url));
}

// Routes that require a session. The (app) layout redirects a signed-in account
// without a car to /onboarding; this only rejects visitors with no cookie at all.
// Next.js needs a literal array here; it is parsed at build time, so every signed-in
// route from SPEC.md must be listed (proxy.test.ts fails when one is missing).
export const config = {
  matcher: [
    "/",
    "/garage",
    "/history",
    "/costs",
    "/paperwork",
    "/settings",
    "/onboarding",
  ],
};
