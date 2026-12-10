// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { config, proxy } from "./proxy";

const sessionCookie = ".AspNetCore.Identity.Application=session-value";

function request(
  path: string,
  cookie?: string,
  headers: Record<string, string> = {},
): NextRequest {
  return new NextRequest(`http://localhost${path}`, {
    headers: {
      ...(cookie ? { cookie } : {}),
      ...headers,
    },
  });
}

describe("proxy", () => {
  it("protects the signed-in routes and the API", () => {
    expect(config.matcher).toEqual(
      expect.arrayContaining(["/", "/garage", "/onboarding", "/api/:path*"]),
    );
  });

  it("sends a visitor without a session cookie to /login", () => {
    const response = proxy(request("/"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost/login");
  });

  it("lets a request with an Identity cookie continue", () => {
    const response = proxy(request("/", sessionCookie));

    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("does not cookie-gate API calls", () => {
    const response = proxy(request("/api/v1/auth/login"));

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
  });

  it("drops the client's forwarded headers before the API rewrite", () => {
    // A browser can set these, and the API trusts them from this container.
    const response = proxy(
      request("/api/v1/auth/login", undefined, {
        "x-forwarded-for": "203.0.113.9",
        "x-forwarded-proto": "https",
        "x-request-id": "keep-me",
      }),
    );

    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(response.headers.get("x-middleware-request-x-forwarded-for")).toBeNull();
    expect(response.headers.get("x-middleware-request-x-forwarded-proto")).toBeNull();
    // Other request headers still reach the API.
    expect(response.headers.get("x-middleware-request-x-request-id")).toBe("keep-me");
  });
});
