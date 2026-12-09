"use client";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type PanelId = "problem" | "canvas" | "editor";
export type SidePanel = Exclude<PanelId, "canvas">;

export const SIDE_MIN = 260;
export const SIDE_MAX = 720;
export const COLLAPSED_PX = 44;

interface LayoutState {
  /** Left to right. */
  order: PanelId[];
  /** Pixel width of each side panel; the canvas takes whatever is left. */
  widths: Record<SidePanel, number>;
  collapsed: Record<SidePanel, boolean>;
  move: (id: PanelId, dir: -1 | 1) => void;
  setWidth: (id: SidePanel, px: number) => void;
  toggle: (id: SidePanel) => void;
  reset: () => void;
}

const DEFAULTS = {
  order: ["problem", "canvas", "editor"] as PanelId[],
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
      move: (id, dir) =>
        set((s) => {
          const i = s.order.indexOf(id);
          const j = i + dir;
          if (i < 0 || j < 0 || j >= s.order.length) return s;
          const order = [...s.order];
          [order[i], order[j]] = [order[j]!, order[i]!];
          return { order };
        }),
      setWidth: (id, px) => set((s) => ({ widths: { ...s.widths, [id]: clampWidth(px) } })),
      toggle: (id) => set((s) => ({ collapsed: { ...s.collapsed, [id]: !s.collapsed[id] } })),
      reset: () => set({ ...DEFAULTS }),
    }),
    {
      name: "sqlempire:layout",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => ({ order: s.order, widths: s.widths, collapsed: s.collapsed }),
    },
  ),
);
