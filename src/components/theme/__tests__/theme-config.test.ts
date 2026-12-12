import { describe, expect, it } from "vitest";
import {
  DARK_PALETTES,
  DEFAULT_DARK_PALETTE,
  DEFAULT_LIGHT_PALETTE,
  isDarkPaletteId,
  isLightPaletteId,
  LIGHT_PALETTES,
} from "@/components/theme/theme-config";

describe("theme palette config", () => {
  it("provides multiple light and dark palettes with valid defaults", () => {
    expect(LIGHT_PALETTES.length).toBeGreaterThanOrEqual(3);
    expect(DARK_PALETTES.length).toBeGreaterThanOrEqual(3);
    expect(isLightPaletteId(DEFAULT_LIGHT_PALETTE)).toBe(true);
    expect(isDarkPaletteId(DEFAULT_DARK_PALETTE)).toBe(true);
  });

  it("rejects unknown palette ids", () => {
    expect(isLightPaletteId("neon-pink")).toBe(false);
    expect(isLightPaletteId(null)).toBe(false);
    expect(isDarkPaletteId("classic-navy")).toBe(false);
    expect(isDarkPaletteId(null)).toBe(false);
  });
});

