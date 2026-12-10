import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { takeGarageEntrance } from "./entrance";

const nativeSessionStorage = window.sessionStorage;

beforeEach(() => {
  window.sessionStorage.clear();
});

afterEach(() => {
  Object.defineProperty(window, "sessionStorage", {
    configurable: true,
    value: nativeSessionStorage,
  });
});

describe("takeGarageEntrance", () => {
  it("grants the entrance the first time and never again in the same session", () => {
    expect(takeGarageEntrance()).toBe(true);
    expect(takeGarageEntrance()).toBe(false);
  });

  it("grants the entrance again in a new browser session", () => {
    expect(takeGarageEntrance()).toBe(true);

    // A new tab starts with an empty session storage.
    window.sessionStorage.clear();

    expect(takeGarageEntrance()).toBe(true);
  });

  it("skips the entrance when the browser blocks session storage", () => {
    Object.defineProperty(window, "sessionStorage", {
      configurable: true,
      get() {
        throw new Error("Storage is disabled");
      },
    });

    expect(takeGarageEntrance()).toBe(false);
  });
});
