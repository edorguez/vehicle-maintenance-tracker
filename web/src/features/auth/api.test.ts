// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import type { AuthUserResponse } from "@/lib/api-client";
import { loadSession, signIn, signInAsDemo, signOut, signUp } from "./api";

// The generated client needs an absolute base URL outside a browser.
apiClient.setConfig({ baseUrl: "http://web.local" });

const user: AuthUserResponse = {
  id: "019b0000-0000-7000-8000-000000000000",
  email: "alex@example.com",
  displayName: "Alex Rivera",
  hasVehicle: false,
  isDemo: false,
};

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function generatedRequest(index = 0): Request {
  const call = fetchMock.mock.calls[index]?.[0];
  expect(call).toBeInstanceOf(Request);
  return call as Request;
}

describe("signIn", () => {
  it("signs in through the generated client with the CSRF header", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(user));

    const result = await signIn("alex@example.com", "Sup3r-secret!");

    expect(result).toEqual({ ok: true, user });
    const request = generatedRequest();
    expect(request.url).toBe("http://web.local/api/v1/auth/login");
    expect(request.method).toBe("POST");
    expect(request.headers.get("X-CSRF")).toBe("1");
    expect(await request.clone().json()).toEqual({
      email: "alex@example.com",
      password: "Sup3r-secret!",
    });
  });

  it("turns a 401 ProblemDetails into a generic message", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          title: "Invalid email or password.",
          detail: "Check the email and password and try again.",
        },
        401,
      ),
    );

    const result = await signIn("alex@example.com", "wrong");

    expect(result).toEqual({
      ok: false,
      status: 401,
      problem: {
        message: "Check the email and password and try again.",
        fieldErrors: {},
      },
    });
  });
});

describe("signUp", () => {
  it("returns field errors from a validation problem", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          title: "One or more validation errors occurred.",
          errors: { password: ["Passwords must have at least one digit."] },
        },
        400,
      ),
    );

    const result = await signUp({
      displayName: "Alex Rivera",
      email: "alex@example.com",
      password: "password",
    });

    expect(result).toEqual({
      ok: false,
      status: 400,
      problem: {
        message: "One or more validation errors occurred.",
        fieldErrors: { password: ["Passwords must have at least one digit."] },
      },
    });
  });
});

describe("signInAsDemo", () => {
  it("posts to the documented demo endpoint with the CSRF header", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ ...user, isDemo: true }));

    const result = await signInAsDemo();

    expect(result).toEqual({ ok: true, user: { ...user, isDemo: true } });
    const request = generatedRequest();
    expect(request.url).toBe("http://web.local/api/v1/auth/demo");
    expect(request.method).toBe("POST");
    expect(request.headers.get("X-CSRF")).toBe("1");
  });

  it("reports a disabled demo as a problem", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ title: "Not Found" }, 404));

    const result = await signInAsDemo();

    expect(result).toEqual({
      ok: false,
      status: 404,
      problem: { message: "The demo is unavailable right now.", fieldErrors: {} },
    });
  });
});

describe("session helpers", () => {
  it("returns the signed-in user", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(user));

    await expect(loadSession()).resolves.toEqual({ status: "signed-in", user });
  });

  it("reports an expired session as signed out", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 401 }));

    await expect(loadSession()).resolves.toEqual({ status: "signed-out" });
  });

  it("does not report a throttled or failing API as signed out", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 429 }));

    await expect(loadSession()).resolves.toEqual({ status: "unavailable" });
  });

  it("does not report a server error as signed out", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));

    await expect(loadSession()).resolves.toEqual({ status: "unavailable" });
  });

  it("signs out with the CSRF header", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

    await expect(signOut()).resolves.toBe(true);

    const request = generatedRequest();
    expect(request.url).toBe("http://web.local/api/v1/auth/logout");
    expect(request.method).toBe("POST");
    expect(request.headers.get("X-CSRF")).toBe("1");
  });

  it("reports a throttled or failing sign-out as unsuccessful", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 429 }));

    await expect(signOut()).resolves.toBe(false);
  });

  it("reports a network failure during sign-out as unsuccessful", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));

    await expect(signOut()).resolves.toBe(false);
  });
});
