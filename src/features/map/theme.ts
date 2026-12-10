import type { StateKey } from "@/domain/rules/stats";

export interface MapPalette {
  ocean: string; land: string; border: string;
  state: Record<StateKey, string>;
}

/** Colour is never the only channel: the list view and legend also use labels/glyphs. */
export const PALETTES: Record<"dark" | "light", MapPalette> = {
  dark: {
    ocean: "#07111f", land: "#162235", border: "#2a3a52",
    state: { visited: "#10b981", residenceCurrent: "#2dd4bf", residenceFormer: "#0f766e", planned: "#60a5fa", wishlist: "#f59e0b", transit: "#94a3b8", favorite: "#f472b6" },
  },
  light: {
    ocean: "#cfe3f1", land: "#f1f4f8", border: "#b7c3d1",
    state: { visited: "#059669", residenceCurrent: "#0d9488", residenceFormer: "#115e59", planned: "#2563eb", wishlist: "#d97706", transit: "#64748b", favorite: "#db2777" },
  },
};

export const STATE_ORDER: StateKey[] = ["visited", "residenceCurrent", "residenceFormer", "planned", "wishlist", "transit", "favorite"];
