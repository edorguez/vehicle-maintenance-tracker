import { create } from "zustand";
import type { ComponentKey } from "./catalog";

/** US-8: the pill switches the 3D emphasis and the panel below. */
export type PanelMode = "parts" | "fluids";

type GarageState = {
  selectedKey: ComponentKey | null;
  hoveredKey: ComponentKey | null;
  mode: PanelMode;
  /** The idle rotation stops for good after the first real interaction. */
  interacted: boolean;
  select: (key: ComponentKey) => void;
  clearSelection: () => void;
  hover: (key: ComponentKey | null) => void;
  setMode: (mode: PanelMode) => void;
  interact: () => void;
};

/** UI state shared by the 3D car and the component list. */
export const useGarageStore = create<GarageState>((set) => ({
  selectedKey: null,
  hoveredKey: null,
  mode: "parts",
  interacted: false,
  // A selection from the list or rail is interaction too, so the camera glide
  // is not dragged away by the idle rotation.
  select: (key) => set({ selectedKey: key, interacted: true }),
  clearSelection: () => set({ selectedKey: null }),
  hover: (key) => set({ hoveredKey: key }),
  setMode: (mode) => set({ mode }),
  interact: () => set({ interacted: true }),
}));
