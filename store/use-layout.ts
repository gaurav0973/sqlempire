"use client";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type PanelId = "problem" | "canvas" | "editor";
export type SidePanel = Exclude<PanelId, "canvas">;

export const SIDE_MIN = 260;
export const SIDE_MAX = 720;
export const COLLAPSED_PX = 44;

/** The panels, left to right. The order is fixed. */
export const PANEL_ORDER: readonly PanelId[] = ["problem", "canvas", "editor"];

interface LayoutState {
  /** Pixel width of each side panel; the canvas takes whatever is left. */
  widths: Record<SidePanel, number>;
  collapsed: Record<SidePanel, boolean>;
  setWidth: (id: SidePanel, px: number) => void;
  toggle: (id: SidePanel) => void;
  reset: () => void;
}

const DEFAULTS = {
  widths: { problem: 340, editor: 400 },
  collapsed: { problem: false, editor: false },
};

export const clampWidth = (px: number) => Math.min(SIDE_MAX, Math.max(SIDE_MIN, Math.round(px)));

/**
 * Panel arrangement, remembered per browser. Hydration is manual (`persist.rehydrate()` after mount) so
 * the server-rendered page and the first client render agree.
 */
export const useLayout = create<LayoutState>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      setWidth: (id, px) => set((s) => ({ widths: { ...s.widths, [id]: clampWidth(px) } })),
      toggle: (id) => set((s) => ({ collapsed: { ...s.collapsed, [id]: !s.collapsed[id] } })),
      reset: () => set({ ...DEFAULTS }),
    }),
    {
      name: "sqlempire:layout",
      // Version 2 dropped the swappable panel order; a stored order from version 1 is ignored.
      version: 2,
      migrate: (stored) => {
        const s = (stored ?? {}) as Partial<LayoutState>;
        return {
          widths: s.widths ?? DEFAULTS.widths,
          collapsed: s.collapsed ?? DEFAULTS.collapsed,
        };
      },
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => ({ widths: s.widths, collapsed: s.collapsed }),
    },
  ),
);
