import { describe, expect, it } from "vitest";
import { restoreDialogFocus } from "./restore-focus";

describe("restoreDialogFocus", () => {
  it("returns focus to a connected control and claims the close event", () => {
    const button = document.createElement("button");
    document.body.append(button);

    const event = new Event("close", { cancelable: true });
    restoreDialogFocus(event, { current: button });

    expect(event.defaultPrevented).toBe(true);
    expect(button).toHaveFocus();

    button.remove();
  });

  it("leaves the event alone when the trigger is the page body", () => {
    const event = new Event("close", { cancelable: true });
    restoreDialogFocus(event, { current: document.body });

    // Focusing <body> is a no-op; claiming the event would suppress the
    // dialog's own fall-through and leave focus nowhere.
    expect(event.defaultPrevented).toBe(false);
  });

  it("leaves the event alone when the trigger has left the page", () => {
    const button = document.createElement("button");
    const event = new Event("close", { cancelable: true });

    restoreDialogFocus(event, { current: button });

    expect(event.defaultPrevented).toBe(false);
  });
});
