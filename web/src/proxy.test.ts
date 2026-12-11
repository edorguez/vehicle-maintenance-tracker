// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { config, proxy } from "./proxy";

const sessionCookie = ".AspNetCore.Identity.Application=session-value";

/** SPEC.md screens: every route in the signed-in area, plus onboarding. */
const SIGNED_IN_ROUTES = [
  "/",
  "/garage",
  "/history",
  "/costs",
  "/paperwork",
  "/settings",
  "/onboarding",
];

/** Signed-out pages, and the API the proxy must keep reachable. */
const PUBLIC_ROUTES = ["/login", "/register"];

function request(path: string, cookie?: string): NextRequest {
  return new NextRequest(`http://localhost${path}`, {
    headers: cookie ? { cookie } : undefined,
  });
}

describe("proxy", () => {
  it("guards every signed-in route", () => {
    // Equality, not a subset: a route missing from the matcher renders for a
    // visitor with no session cookie and only bounces once the client-side
    // session check fails, so a forgotten route has to fail this test.
    expect([...config.matcher].sort()).toEqual([...SIGNED_IN_ROUTES].sort());
  });

  it("leaves the signed-out pages unguarded", () => {
    for (const route of PUBLIC_ROUTES) {
      expect(config.matcher).not.toContain(route);
    }
  });

  it.each(SIGNED_IN_ROUTES)(
    "sends a visitor without a session cookie to /login from %s",
    (route) => {
      const response = proxy(request(route));

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe("http://localhost/login");
    },
  );

  it("lets a request with an Identity cookie continue", () => {
    const response = proxy(request("/", sessionCookie));

    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});
