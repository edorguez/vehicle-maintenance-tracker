import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// Testing Library only auto-cleans when Vitest globals are enabled.
afterEach(() => {
  cleanup();
});

// jsdom has no matchMedia, and the motion scenes ask it for both the responsive
// breakpoints and the reduced-motion preference. The default here is "motion
// allowed at every width"; a test that needs another answer stubs its own.
const MOTION_ALLOWED = "(prefers-reduced-motion: no-preference)";

if (typeof window !== "undefined" && typeof window.matchMedia !== "function") {
  window.matchMedia = vi.fn((query: string) => ({
    matches: query === MOTION_ALLOWED,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}
