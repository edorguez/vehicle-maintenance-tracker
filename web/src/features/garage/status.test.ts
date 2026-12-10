import { describe, expect, it } from "vitest";
import { displayForStatus, statusKeyFromApi } from "./status";

describe("status presentation", () => {
  it("uses the DESIGN.md symbol, text and colour for every status", () => {
    // DESIGN.md > Tokens: "Status is never color alone".
    expect(displayForStatus("Good")).toMatchObject({
      symbol: "●",
      label: "Good",
      textClass: "text-good",
    });
    expect(displayForStatus("DueSoon")).toMatchObject({
      symbol: "▲",
      label: "Due soon",
      textClass: "text-soon",
    });
    expect(displayForStatus("Overdue")).toMatchObject({
      symbol: "■",
      label: "Overdue",
      textClass: "text-alert",
    });
    expect(displayForStatus("NeedsRepair")).toMatchObject({
      symbol: "◆",
      label: "Needs repair",
      textClass: "text-alert",
    });
    expect(displayForStatus("NoData")).toMatchObject({
      symbol: "○",
      label: "No data",
      textClass: "text-unknown",
    });
  });

  it("shows null as Untracked, not as a missing history", () => {
    expect(statusKeyFromApi(null)).toBe("untracked");
    expect(displayForStatus(null)).toMatchObject({
      symbol: "—",
      label: "Untracked",
      textClass: "text-unknown",
    });
  });

  it("keeps one colour per meaning across statuses", () => {
    expect(displayForStatus("Overdue").textClass).toBe(
      displayForStatus("NeedsRepair").textClass,
    );
    expect(displayForStatus("Good").textClass).not.toBe(
      displayForStatus("DueSoon").textClass,
    );
  });

  it("fills the life bar in the same meaning colour as the text", () => {
    expect(displayForStatus("Good")).toMatchObject({ barClass: "bg-good" });
    expect(displayForStatus("DueSoon")).toMatchObject({ barClass: "bg-soon" });
    expect(displayForStatus("Overdue")).toMatchObject({ barClass: "bg-alert" });
    expect(displayForStatus("NeedsRepair")).toMatchObject({ barClass: "bg-alert" });
    expect(displayForStatus("NoData")).toMatchObject({ barClass: "bg-unknown" });
    expect(displayForStatus(null)).toMatchObject({ barClass: "bg-unknown" });
  });

  it("falls back to No data instead of crashing on an unknown status", () => {
    expect(statusKeyFromApi("SomethingNew")).toBe("no-data");
  });
});
