/**
 * The `@theme` block in src/app/globals.css is the single source of truth for
 * these values. UI code can use `tokenVar`; three.js materials cannot read CSS
 * variables, so the 3D layer resolves them with `readToken` at runtime.
 */
export const designTokens = {
  bay: "--color-bay",
  panel: "--color-panel",
  line: "--color-line",
  ink: "--color-ink",
  inkMuted: "--color-ink-muted",
  scan: "--color-scan",
  good: "--color-good",
  soon: "--color-soon",
  alert: "--color-alert",
  unknown: "--color-unknown",
} as const;

export type DesignToken = keyof typeof designTokens;

export function tokenVar(token: DesignToken): string {
  return `var(${designTokens[token]})`;
}

export function readToken(
  token: DesignToken,
  element: Element = document.documentElement,
): string {
  const value = getComputedStyle(element).getPropertyValue(designTokens[token]).trim();

  if (value === "") {
    throw new Error(`Design token ${designTokens[token]} is not defined`);
  }

  return value;
}
