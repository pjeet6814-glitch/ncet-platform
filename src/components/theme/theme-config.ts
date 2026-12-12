export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export type LightPaletteId = "classic-navy" | "warm-paper" | "cool-slate";
export type DarkPaletteId = "graphite" | "midnight-navy" | "oled-black";

export interface PaletteOption<T extends string> {
  id: T;
  label: string;
  description: string;
  swatchBg: string;
  swatchSurface: string;
  swatchAccent: string;
}

export const DEFAULT_LIGHT_PALETTE: LightPaletteId = "classic-navy";
export const DEFAULT_DARK_PALETTE: DarkPaletteId = "graphite";

export const LIGHT_PALETTES: PaletteOption<LightPaletteId>[] = [
  {
    id: "classic-navy",
    label: "Classic White",
    description: "Crisp white surface with deep navy controls",
    swatchBg: "#ffffff",
    swatchSurface: "#f8fafc",
    swatchAccent: "#0f274a",
  },
  {
    id: "warm-paper",
    label: "Warm Paper",
    description: "Low-glare ivory paper tone for long reading",
    swatchBg: "#fbfaf7",
    swatchSurface: "#f3efe6",
    swatchAccent: "#1e3a5f",
  },
  {
    id: "cool-slate",
    label: "Soft Slate",
    description: "Gentle cool-gray canvas with muted contrast",
    swatchBg: "#f8fafc",
    swatchSurface: "#eef2f6",
    swatchAccent: "#0f274a",
  },
];

export const DARK_PALETTES: PaletteOption<DarkPaletteId>[] = [
  {
    id: "graphite",
    label: "Graphite",
    description: "Neutral charcoal dark without heavy blue tint",
    swatchBg: "#0d0f12",
    swatchSurface: "#16191f",
    swatchAccent: "#3b82f6",
  },
  {
    id: "midnight-navy",
    label: "Midnight Navy",
    description: "Deep slate-navy dark surface",
    swatchBg: "#0b1220",
    swatchSurface: "#111a2e",
    swatchAccent: "#2563eb",
  },
  {
    id: "oled-black",
    label: "True Black",
    description: "Pure black high-contrast surface for OLED screens",
    swatchBg: "#000000",
    swatchSurface: "#0d0e12",
    swatchAccent: "#3b82f6",
  },
];

export function isLightPaletteId(value: string | null): value is LightPaletteId {
  return (
    value === "classic-navy" ||
    value === "warm-paper" ||
    value === "cool-slate"
  );
}

export function isDarkPaletteId(value: string | null): value is DarkPaletteId {
  return (
    value === "graphite" ||
    value === "midnight-navy" ||
    value === "oled-black"
  );
}

