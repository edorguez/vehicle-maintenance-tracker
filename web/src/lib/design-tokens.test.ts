import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { designTokens, readToken, tokenVar, type DesignToken } from "./design-tokens";

// Vitest runs with its root at web/ (see vitest.config.mts and `pnpm -C web test`).
const globalsCss = readFileSync(path.join(process.cwd(), "src/app/globals.css"), "utf8");

// DESIGN.md is the source of truth. The values below must match it exactly.
const expectedPalette: Record<DesignToken, string> = {
  bay: "#07111A",
  panel: "#0D1B26",
  line: "#23404F",
  ink: "#E6F1F5",
  inkMuted: "#8FA8B5",
  scan: "#6FD6F2",
  good: "#3DDC97",
  soon: "#FFC145",
  alert: "#FF6B6B",
  unknown: "#8696A3",
};

describe("design tokens", () => {
  it.each(Object.entries(expectedPalette))(
    "defines %s once in the Tailwind theme with the DESIGN.md value",
    (token, value) => {
      const name = designTokens[token as DesignToken];
      const declarations = [...globalsCss.matchAll(new RegExp(`${name}:\\s*([^;]+);`, "g"))];

      expect(declarations, `${name} must be declared exactly once`).toHaveLength(1);
      expect(declarations[0]?.[1]?.trim().toUpperCase()).toBe(value);
    },
  );

  it("returns CSS variable references for UI and 3D consumers", () => {
    expect(tokenVar("good")).toBe("var(--color-good)");
  });

  it("resolves a token from the document stylesheet for three.js materials", () => {
    const style = document.createElement("style");
    style.textContent = ":root { --color-scan: #6FD6F2; }";
    document.head.append(style);

    expect(readToken("scan")).toBe("#6FD6F2");
  });

  it("throws when the stylesheet does not define the token", () => {
    expect(() => readToken("bay", document.createElement("div"))).toThrow("--color-bay");
  });
});
