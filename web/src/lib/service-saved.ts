import { create } from "zustand";

/**
 * A service save is a cross-feature event: the shared Log service form lives
 * with the history feature, but the "service saved" moment plays on the garage
 * and the costs totals. This tiny store carries the component keys that were
 * just saved so the garage can play the right parts without the form importing
 * garage code.
 */
export type ServiceSavedSignal = {
  /** Monotonic id, so a listener ignores a signal it has already handled. */
  sequence: number;
  /** The component keys tagged on the saved record. */
  componentKeys: string[];
};

type ServiceSavedState = {
  signal: ServiceSavedSignal | null;
  sequence: number;
  markSaved: (componentKeys: string[]) => void;
  clear: (sequence?: number) => void;
};

export const useServiceSavedStore = create<ServiceSavedState>((set) => ({
  signal: null,
  sequence: 0,
  markSaved: (componentKeys) =>
    set((state) => {
      const sequence = state.sequence + 1;

      return { sequence, signal: { sequence, componentKeys } };
    }),
  // A listener clears only its own signal; a newer save stays in place.
  clear: (sequence) =>
    set((state) =>
      sequence === undefined || state.signal?.sequence === sequence
        ? { signal: null }
        : state,
    ),
}));
