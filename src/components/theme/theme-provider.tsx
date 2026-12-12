"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import {
  DEFAULT_DARK_PALETTE,
  DEFAULT_LIGHT_PALETTE,
  isDarkPaletteId,
  isLightPaletteId,
  type DarkPaletteId,
  type LightPaletteId,
  type ResolvedTheme,
  type ThemePreference,
} from "@/components/theme/theme-config";

const THEME_STORAGE_KEY = "ncet-theme";
const LIGHT_PALETTE_KEY = "ncet-light-palette";
const DARK_PALETTE_KEY = "ncet-dark-palette";

interface ThemeContextValue {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  lightPalette: LightPaletteId;
  darkPalette: DarkPaletteId;
  setPreference: (next: ThemePreference) => void;
  setLightPalette: (next: LightPaletteId) => void;
  setDarkPalette: (next: DarkPaletteId) => void;
  toggleLightDark: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function readStoredPreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === "light" || raw === "dark" || raw === "system") {
      return raw;
    }
  } catch {
    // Ignore storage access errors
  }
  return "system";
}

function readStoredLightPalette(): LightPaletteId {
  if (typeof window === "undefined") return DEFAULT_LIGHT_PALETTE;
  try {
    const raw = window.localStorage.getItem(LIGHT_PALETTE_KEY);
    if (isLightPaletteId(raw)) {
      return raw;
    }
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_LIGHT_PALETTE;
}

function readStoredDarkPalette(): DarkPaletteId {
  if (typeof window === "undefined") return DEFAULT_DARK_PALETTE;
  try {
    const raw = window.localStorage.getItem(DARK_PALETTE_KEY);
    if (isDarkPaletteId(raw)) {
      return raw;
    }
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_DARK_PALETTE;
}

function applyAppearanceToDocument(
  preference: ThemePreference,
  lightPalette: LightPaletteId,
  darkPalette: DarkPaletteId
): ResolvedTheme {
  const resolved: ResolvedTheme =
    preference === "system" ? getSystemTheme() : preference;

  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.classList.toggle("dark", resolved === "dark");
    root.dataset.lightPalette = lightPalette;
    root.dataset.darkPalette = darkPalette;
  }

  return resolved;
}

const emptySubscribe = () => () => {};

function useIsHydrated(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const hydrated = useIsHydrated();
  const [preference, setPreferenceState] = useState<ThemePreference>(() =>
    readStoredPreference()
  );
  const [lightPalette, setLightPaletteState] = useState<LightPaletteId>(() =>
    readStoredLightPalette()
  );
  const [darkPalette, setDarkPaletteState] = useState<DarkPaletteId>(() =>
    readStoredDarkPalette()
  );
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(() =>
    getSystemTheme()
  );

  const resolvedTheme: ResolvedTheme =
    preference === "system" ? systemTheme : preference;

  useEffect(() => {
    applyAppearanceToDocument(preference, lightPalette, darkPalette);
  }, [preference, lightPalette, darkPalette, systemTheme]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      setSystemTheme(media.matches ? "dark" : "light");
    };
    media.addEventListener("change", onChange);

    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY) {
        setPreferenceState(readStoredPreference());
      } else if (event.key === LIGHT_PALETTE_KEY) {
        setLightPaletteState(readStoredLightPalette());
      } else if (event.key === DARK_PALETTE_KEY) {
        setDarkPaletteState(readStoredDarkPalette());
      }
    };
    window.addEventListener("storage", onStorage);

    return () => {
      media.removeEventListener("change", onChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const setPreference = useCallback(
    (next: ThemePreference) => {
      setPreferenceState(next);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage access errors
      }
      applyAppearanceToDocument(next, lightPalette, darkPalette);
    },
    [darkPalette, lightPalette]
  );

  const setLightPalette = useCallback(
    (next: LightPaletteId) => {
      setLightPaletteState(next);
      try {
        window.localStorage.setItem(LIGHT_PALETTE_KEY, next);
      } catch {
        // Ignore storage access errors
      }
      applyAppearanceToDocument(preference, next, darkPalette);
    },
    [darkPalette, preference]
  );

  const setDarkPalette = useCallback(
    (next: DarkPaletteId) => {
      setDarkPaletteState(next);
      try {
        window.localStorage.setItem(DARK_PALETTE_KEY, next);
      } catch {
        // Ignore storage access errors
      }
      applyAppearanceToDocument(preference, lightPalette, next);
    },
    [lightPalette, preference]
  );

  const toggleLightDark = useCallback(() => {
    const next: ThemePreference = resolvedTheme === "dark" ? "light" : "dark";
    setPreference(next);
  }, [resolvedTheme, setPreference]);

  const safeValue: ThemeContextValue = {
    preference: hydrated ? preference : "system",
    resolvedTheme: hydrated ? resolvedTheme : "light",
    lightPalette: hydrated ? lightPalette : DEFAULT_LIGHT_PALETTE,
    darkPalette: hydrated ? darkPalette : DEFAULT_DARK_PALETTE,
    setPreference,
    setLightPalette,
    setDarkPalette,
    toggleLightDark,
  };

  return (
    <ThemeContext.Provider value={safeValue}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return context;
}
