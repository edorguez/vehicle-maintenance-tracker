import type { ComponentGroup } from "../catalog";
import type { PanelMode } from "../store";

/**
 * US-8: the Parts/Fluids pill changes the 3D emphasis as well as the panel.
 * Untracked parts are listed under Parts, so they follow the parts mode; a
 * hovered or selected part stays lit in either mode.
 */
export type PartEmphasis = "active" | "normal" | "dim";

export function emphasisFor(
  group: ComponentGroup,
  mode: PanelMode,
  highlighted: boolean,
): PartEmphasis {
  if (highlighted) {
    return "active";
  }

  const inMode = group === "fluid" ? mode === "fluids" : mode === "parts";

  return inMode ? "normal" : "dim";
}
