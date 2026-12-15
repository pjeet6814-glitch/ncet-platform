import { Suspense } from "react";
import Link from "next/link";
import { BookOpenCheck, LogOut, Shield } from "lucide-react";
import { siteConfig } from "@/config/site";
import { requireAdminSession } from "@/lib/auth/session";
import { signOutAction } from "@/lib/auth/actions";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/layout/container";
import { StatusNotice } from "@/components/ui/status-notice";
import {
  ThemePalettePopover,
  ThemeToggleButton,
} from "@/components/theme/theme-toggle";

const adminNavItems = [
  { label: "Overview", href: "/admin" },
  { label: "Exams", href: "/admin/exams" },
  { label: "Questions", href: "/admin/questions" },
  { label: "Question Stats", href: "/admin/question-stats" },
  { label: "Reports", href: "/admin/reports" },
  { label: "Subjects", href: "/admin/subjects" },
  { label: "Students", href: "/admin/students" },
];

async function AdminConfigNotice() {
  const session = await requireAdminSession("/admin");

  if (!session.configured) {
    return (
      <Container className="pb-6">
        <StatusNotice
          title="Supabase Environment Not Configured"
          description="Admin verification requires Supabase authentication and PostgreSQL profiles. Configure .env.local and apply migrations in supabase/migrations/ to enable the administrator console."
        />
      </Container>
    );
  }

  return null;
}

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex min-h-screen flex-col bg-surface/50">
      <header className="border-b border-border bg-background">
        <Container>
          <div className="flex h-16 items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Link href="/admin" className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
                  <BookOpenCheck className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="text-sm font-bold tracking-tight text-foreground">
                  {siteConfig.brandName}
                </span>
              </Link>
              <span className="inline-flex items-center gap-1 rounded border border-primary/20 bg-accent-soft px-2 py-0.5 text-xs font-semibold text-primary">
                <Shield className="h-3 w-3" aria-hidden="true" />
                Admin
              </span>
            </div>

            <nav
              aria-label="Admin navigation"
              className="hidden items-center gap-1 md:flex"
            >
              {adminNavItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface hover:text-foreground"
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            <div className="flex items-center gap-2">
              <ThemeToggleButton />
              <ThemePalettePopover />
              <Button variant="outline" size="sm" asChild>
                <Link href="/dashboard">Student View</Link>
              </Button>
              <form action={signOutAction}>
                <Button type="submit" variant="ghost" size="sm">
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign Out
                </Button>
              </form>
            </div>
          </div>

          <nav
            aria-label="Admin mobile navigation"
            className="flex gap-2 overflow-x-auto border-t border-border py-2 md:hidden"
          >
            {adminNavItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="shrink-0 rounded-md px-2.5 py-1 text-xs font-medium text-muted-foreground hover:bg-surface hover:text-foreground"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </Container>
      </header>

      <main className="flex-1 py-8 sm:py-10">
        <Suspense fallback={null}>
          <AdminConfigNotice />
        </Suspense>
        {children}
      </main>
    </div>
  );
}

