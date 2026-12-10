import { create } from "zustand";
import type { ComponentKey } from "./catalog";

type GarageState = {
  selectedKey: ComponentKey | null;
  hoveredKey: ComponentKey | null;
  select: (key: ComponentKey) => void;
  hover: (key: ComponentKey | null) => void;
};

/** UI state shared by the 3D car and the component list. */
export const useGarageStore = create<GarageState>((set) => ({
  selectedKey: null,
  hoveredKey: null,
  select: (key) => set({ selectedKey: key }),
  hover: (key) => set({ hoveredKey: key }),
}));
