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
  /** The control that opened the drawer, so closing it can restore focus. */
  selectionTrigger: HTMLElement | null;
  select: (key: ComponentKey, trigger?: HTMLElement | null) => void;
  clearSelection: () => void;
  hover: (key: ComponentKey | null) => void;
  setMode: (mode: PanelMode) => void;
  interact: () => void;
};

/** UI state shared by the 3D car and the component list. */
export const useGarageStore = create<GarageState>((set, get) => ({
  selectedKey: null,
  hoveredKey: null,
  mode: "parts",
  interacted: false,
  selectionTrigger: null,
  // A selection from the list or rail is interaction too, so the camera glide
  // is not dragged away by the idle rotation.
  select: (key, trigger = null) =>
    set((state) => ({
      selectedKey: key,
      interacted: true,
      // A car click has no focusable trigger, so it keeps the last one while
      // the drawer stays open; clearing the selection drops it.
      selectionTrigger: trigger ?? state.selectionTrigger,
    })),
  clearSelection: () => {
    const trigger = get().selectionTrigger;

    set({ selectedKey: null, selectionTrigger: null });

    // DESIGN.md: the panel is the keyboard equivalent of the car, so closing
    // the drawer returns the user to the row that opened it instead of <body>.
    if (trigger?.isConnected) {
      trigger.focus();
    }
  },
  hover: (key) => set({ hoveredKey: key }),
  setMode: (mode) => set({ mode }),
  interact: () => set({ interacted: true }),
}));
