import { describe, expect, it } from "vitest";
import { statusesByKey, toneFor } from "./car-status";

describe("live car statuses", () => {
  it("maps every health status to the same meaning colour the list uses", () => {
    const statuses = statusesByKey([
      { key: "tires", status: "Overdue" },
      { key: "battery", status: "DueSoon" },
      { key: "engine", status: "Good" },
      { key: "transmission", status: "NoData" },
      { key: "suspension", status: "NeedsRepair" },
      { key: "seats", status: null },
    ]);

    expect(statuses).toEqual({
      tires: "overdue",
      battery: "due-soon",
      engine: "good",
      transmission: "no-data",
      suspension: "needs-repair",
      seats: "untracked",
    });
    expect(toneFor(statuses.tires)).toBe("alert");
    expect(toneFor(statuses["brake-fluid"])).toBe("unknown");
  });

  it("ignores keys the client catalog does not know", () => {
    expect(statusesByKey([{ key: "moon-roof", status: "Overdue" }])).toEqual({});
  });

  it("stays neutral until health arrives, instead of inventing a status", () => {
    expect(statusesByKey(null)).toEqual({});
    expect(statusesByKey(undefined)).toEqual({});
    expect(toneFor(undefined)).toBe("unknown");
  });

  it("never colours untracked parts as a tracked status", () => {
    expect(statusesByKey([{ key: "body", status: null }]).body).toBe("untracked");
    expect(toneFor("untracked")).toBe("unknown");
  });
});
