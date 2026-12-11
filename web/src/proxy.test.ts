// @vitest-environment node
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { config, proxy } from "./proxy";

const sessionCookie = ".AspNetCore.Identity.Application=session-value";

/** Signed-out pages, outside the (app) route group. */
const PUBLIC_ROUTES = ["/login", "/register"];

const APP_DIR = fileURLToPath(new URL("./app/(app)", import.meta.url));

/**
 * Every route the signed-in area serves, read from the App Router tree rather
 * than from a list in this file, so a page added later is discovered even when
 * nobody remembers to update the proxy or this test. Route groups in
 * parentheses add no path segment; a dynamic segment keeps its bracket name.
 */
function signedInRoutes(directory = APP_DIR, base = ""): string[] {
  const routes: string[] = [];

  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);

    if (entry.isDirectory()) {
      const segment = entry.name.startsWith("(") ? base : `${base}/${entry.name}`;
      routes.push(...signedInRoutes(path, segment));
      continue;
    }

    if (entry.name === "page.tsx") {
      routes.push(base === "" ? "/" : base);
    }
  }

  return routes;
}

/**
 * Next.js matcher entries are an exact path or a prefix ending in `/:path*`, so
 * `/history/:path*` guards `/history/019b…` while `/history` does not.
 */
function covers(matcher: string, route: string): boolean {
  if (matcher === route) {
    return true;
  }

  const prefix = matcher.endsWith("/:path*") ? matcher.slice(0, -"/:path*".length) : null;

  return prefix !== null && route.startsWith(`${prefix}/`);
}

function request(path: string, cookie?: string): NextRequest {
  return new NextRequest(`http://localhost${path}`, {
    headers: cookie ? { cookie } : undefined,
  });
}

describe("proxy", () => {
  it("derives the signed-in routes from the app directory", () => {
    const routes = signedInRoutes();

    // Guards against a vacuous run: if the tree walk ever found nothing, the
    // coverage test below would pass while guarding no route at all.
    expect(routes).toContain("/");
    expect(routes.length).toBeGreaterThan(1);
  });

  it("guards every route in src/app/(app)", () => {
    const unguarded = signedInRoutes().filter(
      (route) => !config.matcher.some((matcher) => covers(matcher, route)),
    );

    // A route listed here renders for a visitor with no session cookie. Guard it
    // in proxy.ts, with `/<path>/:path*` when the route has nested pages.
    expect(unguarded).toEqual([]);
  });

  it("leaves the signed-out pages unguarded", () => {
    const guardedPublicRoutes = PUBLIC_ROUTES.filter((route) =>
      config.matcher.some((matcher) => covers(matcher, route)),
    );

    expect(guardedPublicRoutes).toEqual([]);
  });

  it.each(signedInRoutes())(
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
