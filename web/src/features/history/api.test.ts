// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import {
  createRecord,
  deleteRecord,
  loadCatalog,
  loadRecords,
  updateRecord,
  type RecordPage,
} from "./api";
import { emptyFilters } from "./filters";

// The generated client needs an absolute base URL outside a browser.
apiClient.setConfig({ baseUrl: "http://web.local" });

const record = {
  id: "019b0000-0000-7000-8000-000000000002",
  performedOn: "2026-12-08",
  mileage: 52_300,
  title: "Tire rotation",
  category: "Maintenance",
  cost: 119,
  shop: "Main Street Tire",
  notes: null,
  componentKeys: ["tires", "steering"],
  createdAt: "2026-12-08T17:00:00Z",
  updatedAt: "2026-12-08T17:00:00Z",
};

const body = {
  performedOn: "2026-12-08",
  mileage: 52_300,
  title: "Tire rotation",
  category: "Maintenance",
  cost: 119,
  shop: null,
  notes: null,
  componentKeys: ["tires", "steering"],
};

const page: RecordPage = { items: [record], page: 1, pageSize: 20, total: 1 };

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function requestAt(index = 0): Request {
  const call = fetchMock.mock.calls[index]?.[0];
  expect(call).toBeInstanceOf(Request);
  return call as Request;
}

describe("createRecord", () => {
  it("posts the record and returns it", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(record, 201));

    await expect(createRecord(body)).resolves.toEqual({ ok: true, record });

    const request = requestAt();
    expect(request.url).toBe("http://web.local/api/v1/service-records");
    expect(request.method).toBe("POST");
    expect(request.headers.get("X-CSRF")).toBe("1");
    expect(await request.clone().json()).toEqual(body);
  });

  it("returns field errors from a validation problem", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          title: "One or more validation errors occurred.",
          errors: { title: ["Title is required."] },
        },
        400,
      ),
    );

    const result = await createRecord({ ...body, title: null });

    expect(result).toEqual({
      ok: false,
      status: 400,
      problem: {
        message: "One or more validation errors occurred.",
        fieldErrors: { title: ["Title is required."] },
      },
    });
  });
});

describe("updateRecord", () => {
  it("puts the record to its id", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ ...record, title: "Tires" }));

    await expect(updateRecord(record.id, { ...body, title: "Tires" })).resolves.toEqual({
      ok: true,
      record: { ...record, title: "Tires" },
    });

    const request = requestAt();
    expect(request.url).toBe(`http://web.local/api/v1/service-records/${record.id}`);
    expect(request.method).toBe("PUT");
  });
});

describe("loadCatalog", () => {
  it("returns the catalog items", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ items: [{ key: "tires", name: "Tires and wheels", group: "part" }] }),
    );

    await expect(loadCatalog()).resolves.toEqual([
      { key: "tires", name: "Tires and wheels", group: "part" },
    ]);
  });

  it("throws when the API fails so the query can show an error", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));

    await expect(loadCatalog()).rejects.toThrow("catalog");
  });
});

describe("loadRecords", () => {
  it("asks for one page of the current filters", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(page));

    await loadRecords({
      component: "tires",
      category: "Repair",
      from: "2026-01-01",
      to: "2026-12-31",
      page: 2,
    });

    const url = new URL(requestAt().url);

    expect(url.pathname).toBe("/api/v1/service-records");
    expect(url.searchParams.get("component")).toBe("tires");
    expect(url.searchParams.get("category")).toBe("Repair");
    expect(url.searchParams.get("from")).toBe("2026-01-01");
    expect(url.searchParams.get("to")).toBe("2026-12-31");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("pageSize")).toBe("20");
  });

  it("omits filters that are not set", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(page));

    await loadRecords(emptyFilters);

    const url = new URL(requestAt().url);

    expect(url.searchParams.has("component")).toBe(false);
    expect(url.searchParams.has("category")).toBe(false);
    expect(url.searchParams.has("from")).toBe(false);
    expect(url.searchParams.has("to")).toBe(false);
    expect(url.searchParams.get("page")).toBe("1");
  });

  it("returns the page", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(page));

    await expect(loadRecords(emptyFilters)).resolves.toEqual(page);
  });

  it("throws the API's reason so a rejected filter is explainable", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ title: "Validation failed", status: 400, detail: "Unknown component key." }, 400),
    );

    await expect(loadRecords({ ...emptyFilters, component: "nope" })).rejects.toThrow(
      "Unknown component key.",
    );
  });

  it("never turns a failed request into an empty page", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));

    await expect(loadRecords(emptyFilters)).rejects.toThrow("history");
  });
});

describe("deleteRecord", () => {
  it("deletes the record through the generated client", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

    await expect(deleteRecord(record.id)).resolves.toEqual({ ok: true });

    const request = requestAt();
    expect(request.method).toBe("DELETE");
    expect(request.url).toBe(`http://web.local/api/v1/service-records/${record.id}`);
  });

  it("returns the problem when another user's record is not found", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ title: "Not Found", status: 404, detail: "No such record." }, 404),
    );

    await expect(deleteRecord("019b0000-0000-7000-8000-000000000099")).resolves.toMatchObject({
      ok: false,
      problem: { message: "No such record." },
    });
  });
});
