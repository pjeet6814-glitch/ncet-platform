"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpenCheck, LayoutDashboard, LogOut, Menu, Shield, X } from "lucide-react";
import { siteConfig } from "@/config/site";
import { signOutAction } from "@/lib/auth/actions";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/layout/container";
import {
  ThemePalettePanel,
  ThemePalettePopover,
  ThemePreferenceSelector,
  ThemeToggleButton,
} from "@/components/theme/theme-toggle";
import type { UserRole } from "@/types/database";

export interface HeaderAuthState {
  isAuthenticated: boolean;
  role: UserRole | null;
}

function NavLinksList({
  orientation,
  onNavigate,
}: {
  orientation: "horizontal" | "vertical";
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <>
      {siteConfig.primaryNav.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          onClick={onNavigate}
          className={cn(
            "rounded-md px-3 text-sm font-medium transition-colors",
            orientation === "horizontal" ? "py-2" : "py-2.5",
            isActive(item.href)
              ? "bg-surface-muted text-primary font-semibold"
              : "text-muted-foreground hover:bg-surface hover:text-foreground"
          )}
        >
          {item.label}
        </Link>
      ))}
    </>
  );
}

function StaticNavLinksFallback({
  orientation,
  onNavigate,
}: {
  orientation: "horizontal" | "vertical";
  onNavigate?: () => void;
}) {
  return (
    <>
      {siteConfig.primaryNav.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          onClick={onNavigate}
          className={cn(
            "rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface hover:text-foreground",
            orientation === "horizontal" ? "py-2" : "py-2.5"
          )}
        >
          {item.label}
        </Link>
      ))}
    </>
  );
}

export function SiteHeader({
  authState = { isAuthenticated: false, role: null },
}: {
  authState?: HeaderAuthState;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-xs">
      <Container>
        <div className="flex h-16 items-center justify-between gap-4">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-foreground focus-visible:outline-2 focus-visible:outline-offset-4"
            onClick={() => setMobileMenuOpen(false)}
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <BookOpenCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="flex flex-col">
              <span className="text-sm font-bold leading-tight tracking-tight sm:text-base">
                {siteConfig.brandName}
              </span>
              <span className="text-[11px] font-medium leading-tight text-subtle-foreground">
                {siteConfig.brandStatusNote}
              </span>
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 md:flex"
          >
            <Suspense fallback={<StaticNavLinksFallback orientation="horizontal" />}>
              <NavLinksList orientation="horizontal" />
            </Suspense>
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            <ThemeToggleButton />
            <ThemePalettePopover />
            {authState.isAuthenticated ? (
              <>
                {authState.role === "admin" ? (
                  <Button variant="outline" size="sm" asChild>
                    <Link href="/admin">
                      <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                      Admin
                    </Link>
                  </Button>
                ) : null}
                <Button variant="primary" size="sm" asChild>
                  <Link href="/dashboard">
                    <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
                    Dashboard
                  </Link>
                </Button>
                <form action={signOutAction}>
                  <Button type="submit" variant="ghost" size="sm">
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    Sign Out
                  </Button>
                </form>
              </>
            ) : (
              <>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/login">Sign In</Link>
                </Button>
                <Button variant="primary" size="sm" asChild>
                  <Link href="/register">Register</Link>
                </Button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <ThemeToggleButton />
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border text-foreground hover:bg-surface"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </Container>

      {mobileMenuOpen ? (
        <div
          id="mobile-navigation"
          className="border-t border-border bg-background md:hidden"
        >
          <Container className="py-4">
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              <Suspense
                fallback={
                  <StaticNavLinksFallback
                    orientation="vertical"
                    onNavigate={() => setMobileMenuOpen(false)}
                  />
                }
              >
                <NavLinksList
                  orientation="vertical"
                  onNavigate={() => setMobileMenuOpen(false)}
                />
              </Suspense>
            </nav>
            <div className="mt-4 space-y-3 border-t border-border pt-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  Theme
                </span>
                <ThemePreferenceSelector />
              </div>
              <ThemePalettePanel compact />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-border pt-4">
              {authState.isAuthenticated ? (
                <>
                  <Button variant="primary" size="md" asChild>
                    <Link
                      href={authState.role === "admin" ? "/admin" : "/dashboard"}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      {authState.role === "admin" ? "Admin Console" : "Dashboard"}
                    </Link>
                  </Button>
                  <form action={signOutAction}>
                    <Button type="submit" variant="outline" size="md" className="w-full">
                      Sign Out
                    </Button>
                  </form>
                </>
              ) : (
                <>
                  <Button variant="outline" size="md" asChild>
                    <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
                      Sign In
                    </Link>
                  </Button>
                  <Button variant="primary" size="md" asChild>
                    <Link href="/register" onClick={() => setMobileMenuOpen(false)}>
                      Register
                    </Link>
                  </Button>
                </>
              )}
            </div>
          </Container>
        </div>
      ) : null}
    </header>
  );
}
