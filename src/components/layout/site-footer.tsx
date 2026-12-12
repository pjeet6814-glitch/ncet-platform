import Link from "next/link";
import { BookOpenCheck } from "lucide-react";
import { siteConfig } from "@/config/site";
import { Container } from "@/components/layout/container";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border bg-surface">
      <Container className="py-12">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 space-y-3">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <BookOpenCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-base font-bold tracking-tight text-foreground">
                {siteConfig.brandName}
              </span>
            </Link>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              An online computer-based mock examination platform built for NCET
              aspirants in India, designed with server-verified timing,
              automatic grading, and structured performance records.
            </p>
            <p className="text-xs text-subtle-foreground">
              Temporary name and branding while product identity is finalized.
              Built on an extensible exam architecture for future CUET, JEE, and
              NEET support.
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Platform
            </h3>
            <ul className="space-y-2 text-sm">
              {siteConfig.footerNav.platform.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-muted-foreground transition-colors hover:text-primary"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Student Access
            </h3>
            <ul className="space-y-2 text-sm">
              {siteConfig.footerNav.account.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-muted-foreground transition-colors hover:text-primary"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="pt-2 text-xs text-subtle-foreground">
              Support:{" "}
              <a
                href={`mailto:${siteConfig.supportEmail}`}
                className="underline decoration-border-strong underline-offset-2 hover:text-primary"
              >
                {siteConfig.supportEmail}
              </a>
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-border pt-6 text-xs text-subtle-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>{siteConfig.brandName} · Stage 1 Public Foundation</p>
          <p>
            Not affiliated with NTA or NCTE. Mock test structures remain editable
            against official NCET notifications.
          </p>
        </div>
      </Container>
    </footer>
  );
}

