import { NextResponse, type NextRequest } from "next/server";

/**
 * docs/api.md: the auth cookie is HttpOnly, so the browser cannot read it; the
 * proxy checks that it exists and lets the page confirm the session with
 * GET /auth/me. Signed-out visitors are sent to /login (Task 8).
 */
export const AUTH_COOKIE_NAME = ".AspNetCore.Identity.Application";

/**
 * The API trusts `X-Forwarded-For` from this container (Program.cs), and it is a
 * forbidden-looking but settable request header: a browser can choose its own
 * rate-limit partition with it. Drop the client's values before the rewrite so
 * the address comes from this proxy and nothing else.
 */
const CLIENT_SUPPLIED_FORWARDED_HEADERS = ["x-forwarded-for", "x-forwarded-proto"] as const;

function withoutForwardedHeaders(request: NextRequest) {
  const headers = new Headers(request.headers);

  for (const name of CLIENT_SUPPLIED_FORWARDED_HEADERS) {
    headers.delete(name);
  }

  return NextResponse.next({ request: { headers } });
}

export function proxy(request: NextRequest) {
  // API calls return 401 ProblemDetails, never an HTML redirect.
  if (request.nextUrl.pathname.startsWith("/api/")) {
    return withoutForwardedHeaders(request);
  }

  if (request.cookies.has(AUTH_COOKIE_NAME)) {
    return NextResponse.next();
  }

  return NextResponse.redirect(new URL("/login", request.url));
}

// Routes that require a session. The (app) layout redirects a signed-in account
// without a car to /onboarding; this only rejects visitors with no cookie at all.
// /api is rewritten to the API (next.config.ts) and must not be cookie-gated.
// Next.js needs a literal array here; it is parsed at build time.
export const config = {
  matcher: ["/", "/garage", "/onboarding", "/api/:path*"],
};
