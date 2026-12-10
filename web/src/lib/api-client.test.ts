import { describe, expect, it } from "vitest";
import { apiClient, getStatus } from "./api-client";

describe("api client", () => {
  it("builds same-origin URLs through the /api rewrite", () => {
    expect(apiClient.getConfig().baseUrl).toBe("");
    expect(apiClient.buildUrl({ url: "/api/v1/status" })).toBe("/api/v1/status");
  });

  it("re-exports the generated SDK", () => {
    expect(getStatus).toBeTypeOf("function");
  });
});
