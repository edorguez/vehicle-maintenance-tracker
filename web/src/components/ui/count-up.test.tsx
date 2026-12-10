import { render, screen } from "@testing-library/react";
import { gsap } from "gsap";
import { afterEach, describe, expect, it, vi } from "vitest";
import { formatUsd } from "@/lib/format";
import { CountUp } from "./count-up";

const nativeMatchMedia = window.matchMedia;

afterEach(() => {
  window.matchMedia = nativeMatchMedia;
});

/** Answer the reduced-motion query the way the scene's matchMedia does. */
function stubReducedMotion(reduced: boolean) {
  window.matchMedia = vi.fn((query: string) => ({
    matches:
      query === "(prefers-reduced-motion: reduce)"
        ? reduced
        : query === "(prefers-reduced-motion: no-preference)"
          ? !reduced
          : false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

describe("CountUp", () => {
  it("shows the final total on first render instead of counting from zero", () => {
    render(<CountUp value={2147} format={formatUsd} />);

    const total = screen.getByText("$2,147.00");

    expect(total).toBeInTheDocument();
    expect(gsap.getTweensOf(total)).toHaveLength(0);
  });

  it("counts from the shown total to the new one when the value changes", () => {
    const { rerender } = render(<CountUp value={2147} format={formatUsd} />);
    const total = screen.getByText("$2,147.00");

    rerender(<CountUp value={2210} format={formatUsd} />);

    expect(gsap.getTweensOf(total)).not.toHaveLength(0);
  });

  it("sets the new total at once under reduced motion", () => {
    stubReducedMotion(true);

    const { rerender } = render(<CountUp value={2147} format={formatUsd} />);
    const total = screen.getByText("$2,147.00");

    rerender(<CountUp value={2210} format={formatUsd} />);

    expect(total).toHaveTextContent("$2,210.00");
    expect(gsap.getTweensOf(total)).toHaveLength(0);
  });
});
