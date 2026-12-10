import { create } from "zustand";
import type { ComponentKey } from "./catalog";

/** US-8: the pill switches the 3D emphasis and the panel below. */
export type PanelMode = "parts" | "fluids";

type GarageState = {
  selectedKey: ComponentKey | null;
  hoveredKey: ComponentKey | null;
  mode: PanelMode;
  select: (key: ComponentKey) => void;
  hover: (key: ComponentKey | null) => void;
  setMode: (mode: PanelMode) => void;
};

/** UI state shared by the 3D car and the component list. */
export const useGarageStore = create<GarageState>((set) => ({
  selectedKey: null,
  hoveredKey: null,
  mode: "parts",
  select: (key) => set({ selectedKey: key }),
  hover: (key) => set({ hoveredKey: key }),
  setMode: (mode) => set({ mode }),
}));
