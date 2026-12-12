"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Monitor, Moon, Palette, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/components/theme/theme-provider";
import {
  DARK_PALETTES,
  LIGHT_PALETTES,
  type ThemePreference,
} from "@/components/theme/theme-config";

export function ThemeToggleButton({
  className,
  showLabel = false,
}: {
  className?: string;
  showLabel?: boolean;
}) {
  const { resolvedTheme, toggleLightDark } = useTheme();
  const isDark = resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={toggleLightDark}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className={cn(
        "inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-surface",
        className
      )}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4 text-primary" aria-hidden="true" />
      )}
      {showLabel ? <span>{isDark ? "Light" : "Dark"}</span> : null}
    </button>
  );
}

const themeOptions: Array<{
  value: ThemePreference;
  label: string;
  icon: typeof Sun;
}> = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

export function ThemePreferenceSelector({ className }: { className?: string }) {
  const { preference, setPreference } = useTheme();

  return (
    <div
      role="radiogroup"
      aria-label="Color theme preference"
      className={cn(
        "inline-flex rounded-md border border-border bg-surface p-1",
        className
      )}
    >
      {themeOptions.map((option) => {
        const Icon = option.icon;
        const selected = preference === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => setPreference(option.value)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors",
              selected
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function ThemePalettePanel({ compact = false }: { compact?: boolean }) {
  const {
    resolvedTheme,
    lightPalette,
    darkPalette,
    setPreference,
    setLightPalette,
    setDarkPalette,
  } = useTheme();

  return (
    <div className={cn("space-y-4", compact && "space-y-3")}>
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-subtle-foreground">
          Light Palettes
        </p>
        <div
          className={cn(
            "grid gap-2",
            compact ? "grid-cols-1" : "sm:grid-cols-3"
          )}
        >
          {LIGHT_PALETTES.map((palette) => {
            const isSelected = lightPalette === palette.id;
            return (
              <button
                key={palette.id}
                type="button"
                onClick={() => {
                  setLightPalette(palette.id);
                  if (resolvedTheme === "dark") {
                    setPreference("light");
                  }
                }}
                aria-pressed={isSelected}
                className={cn(
                  "flex items-center justify-between gap-2.5 rounded-md border p-2.5 text-left transition-colors",
                  isSelected
                    ? "border-primary bg-accent-soft/60"
                    : "border-border bg-background hover:bg-surface"
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-border-strong"
                    style={{ backgroundColor: palette.swatchBg }}
                    aria-hidden="true"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: palette.swatchAccent }}
                    />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">
                      {palette.label}
                    </p>
                    {!compact ? (
                      <p className="truncate text-[11px] text-subtle-foreground">
                        {palette.description}
                      </p>
                    ) : null}
                  </div>
                </div>
                {isSelected ? (
                  <Check
                    className="h-3.5 w-3.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-subtle-foreground">
          Dark Palettes
        </p>
        <div
          className={cn(
            "grid gap-2",
            compact ? "grid-cols-1" : "sm:grid-cols-3"
          )}
        >
          {DARK_PALETTES.map((palette) => {
            const isSelected = darkPalette === palette.id;
            return (
              <button
                key={palette.id}
                type="button"
                onClick={() => {
                  setDarkPalette(palette.id);
                  if (resolvedTheme === "light") {
                    setPreference("dark");
                  }
                }}
                aria-pressed={isSelected}
                className={cn(
                  "flex items-center justify-between gap-2.5 rounded-md border p-2.5 text-left transition-colors",
                  isSelected
                    ? "border-primary bg-accent-soft/60"
                    : "border-border bg-background hover:bg-surface"
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-border-strong"
                    style={{ backgroundColor: palette.swatchBg }}
                    aria-hidden="true"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: palette.swatchAccent }}
                    />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">
                      {palette.label}
                    </p>
                    {!compact ? (
                      <p className="truncate text-[11px] text-subtle-foreground">
                        {palette.description}
                      </p>
                    ) : null}
                  </div>
                </div>
                {isSelected ? (
                  <Check
                    className="h-3.5 w-3.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ThemePalettePopover({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Choose color palette"
        title="Choose color palette"
        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-surface"
      >
        <Palette className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Theme and color palette settings"
          className="absolute right-0 top-11 z-50 w-64 rounded-lg border border-border bg-background p-4 shadow-lg"
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-foreground">
              Appearance
            </span>
          </div>
          <div className="mb-3">
            <ThemePreferenceSelector className="w-full justify-between" />
          </div>
          <ThemePalettePanel compact />
        </div>
      ) : null}
    </div>
  );
}
