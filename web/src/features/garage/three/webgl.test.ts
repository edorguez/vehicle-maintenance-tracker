import { afterEach, describe, expect, it, vi } from "vitest";
import { isWebGLAvailable } from "./webgl";

function canvasWith(getContext: (type: string) => object | null): HTMLCanvasElement {
  return { getContext } as unknown as HTMLCanvasElement;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("isWebGLAvailable", () => {
  it("returns true when a WebGL2 context is available", () => {
    vi.spyOn(document, "createElement").mockReturnValue(
      canvasWith((type) => (type === "webgl2" ? {} : null)),
    );

    expect(isWebGLAvailable()).toBe(true);
  });

  it("falls back to WebGL1 when WebGL2 is missing", () => {
    vi.spyOn(document, "createElement").mockReturnValue(
      canvasWith((type) => (type === "webgl" ? {} : null)),
    );

    expect(isWebGLAvailable()).toBe(true);
  });

  it("returns false when neither context is available", () => {
    vi.spyOn(document, "createElement").mockReturnValue(canvasWith(() => null));

    expect(isWebGLAvailable()).toBe(false);
  });

  it("returns false when creating the context throws", () => {
    vi.spyOn(document, "createElement").mockReturnValue(
      canvasWith(() => {
        throw new Error("WebGL blocked");
      }),
    );

    expect(isWebGLAvailable()).toBe(false);
  });
});
