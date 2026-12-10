import { beforeEach, describe, expect, it } from "vitest";
import { useServiceSavedStore } from "./service-saved";

beforeEach(() => {
  useServiceSavedStore.setState({ signal: null, sequence: 0 });
});

describe("useServiceSavedStore", () => {
  it("carries the saved component keys with a sequence that only grows", () => {
    const store = useServiceSavedStore.getState();

    store.markSaved(["tires"]);
    store.markSaved(["brakes", "engine"]);

    const { signal, sequence } = useServiceSavedStore.getState();

    expect(sequence).toBe(2);
    expect(signal).toEqual({ sequence: 2, componentKeys: ["brakes", "engine"] });
  });

  it("clears only the signal a listener handled", () => {
    const store = useServiceSavedStore.getState();

    store.markSaved(["tires"]);
    const first = useServiceSavedStore.getState().signal;

    store.markSaved(["brakes"]);

    useServiceSavedStore.getState().clear(first?.sequence);

    // The newer save is still waiting for its own moment.
    expect(useServiceSavedStore.getState().signal?.componentKeys).toEqual(["brakes"]);

    useServiceSavedStore.getState().clear();
    expect(useServiceSavedStore.getState().signal).toBeNull();
  });
});
