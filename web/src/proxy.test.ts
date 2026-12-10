// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { config, proxy } from "./proxy";

const sessionCookie = ".AspNetCore.Identity.Application=session-value";

function request(path: string, cookie?: string): NextRequest {
  return new NextRequest(`http://localhost${path}`, {
    headers: cookie ? { cookie } : undefined,
  });
}

describe("proxy", () => {
  it("protects the signed-in routes", () => {
    expect(config.matcher).toEqual(
      expect.arrayContaining(["/", "/garage", "/onboarding"]),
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
});
