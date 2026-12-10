import { describe, expect, it } from "vitest";
import type { ComponentHealthResponse, HealthResponse } from "@/lib/api-client";
import { savedChanges } from "./service-saved";

function component(
  overrides: Partial<ComponentHealthResponse> & Pick<ComponentHealthResponse, "key">,
): ComponentHealthResponse {
  return {
    name: overrides.key,
    group: "part",
    status: "Good",
    lifeRemaining: 1,
    lastServicedOn: "2026-06-01",
    lastServicedMileage: 48_000,
    dueOn: "2026-12-01",
    dueAtMileage: 53_000,
    intervalMiles: 6_000,
    intervalMonths: 6,
    isCustomInterval: false,
    totalSpent: 0,
    openIssue: null,
    ...overrides,
  };
}

function health(...components: ComponentHealthResponse[]): HealthResponse {
  return {
    currentMileage: 52_300,
    summary: { good: 1, dueSoon: 0, overdue: 0, needsRepair: 0, noData: 0 },
    components,
    attention: [],
  };
}

describe("savedChanges", () => {
  it("reports an overdue part that came back Good as the healed red-to-green moment", () => {
    const before = health(
      component({ key: "tires", status: "Overdue", lifeRemaining: 0 }),
    );
    const after = health(component({ key: "tires", status: "Good", lifeRemaining: 1 }));

    expect(savedChanges(before, after, ["tires"])).toEqual([
      {
        key: "tires",
        fromTone: "alert",
        toTone: "good",
        fromLife: 0,
        toLife: 100,
        healed: true,
      },
    ]);
  });

  it("keeps the change but does not call a No data part healed when it gains a status", () => {
    const before = health(
      component({ key: "transmission", status: "NoData", lifeRemaining: null }),
    );
    const after = health(
      component({ key: "transmission", status: "Good", lifeRemaining: 1 }),
    );

    const changes = savedChanges(before, after, ["transmission"]);

    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({ fromTone: "unknown", toTone: "good", healed: false });
    expect(changes[0]?.fromLife).toBeNull();
  });

  it("only reports the components on the saved record, not every part the odometer moved", () => {
    const before = health(
      component({ key: "tires", status: "Overdue", lifeRemaining: 0 }),
      component({ key: "brakes", status: "Good", lifeRemaining: 0.6 }),
    );
    const after = health(
      component({ key: "tires", status: "Good", lifeRemaining: 1 }),
      component({ key: "brakes", status: "Good", lifeRemaining: 0.5 }),
    );

    expect(savedChanges(before, after, ["tires"]).map((change) => change.key)).toEqual([
      "tires",
    ]);
  });

  it("drops a saved component whose status and life did not change", () => {
    const same = component({ key: "tires", status: "Good", lifeRemaining: 0.9 });

    expect(savedChanges(health(same), health(same), ["tires"])).toEqual([]);
  });

  it("ignores keys this client does not know and duplicates on the record", () => {
    const before = health(component({ key: "tires", status: "Overdue", lifeRemaining: 0 }));
    const after = health(component({ key: "tires", status: "Good", lifeRemaining: 1 }));

    expect(savedChanges(before, after, ["tires", "tires", "moon-roof"])).toHaveLength(1);
  });

  it("returns nothing before the first health read", () => {
    const after = health(component({ key: "tires", status: "Good", lifeRemaining: 1 }));

    expect(savedChanges(null, after, ["tires"])).toEqual([]);
    expect(savedChanges(after, null, ["tires"])).toEqual([]);
  });
});
