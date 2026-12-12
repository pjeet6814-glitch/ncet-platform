import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Container } from "@/components/layout/container";

const paletteLegend = [
  {
    label: "Not visited",
    className: "border-border bg-background text-muted-foreground",
    sampleCode: "01",
  },
  {
    label: "Not answered",
    className:
      "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200",
    sampleCode: "02",
  },
  {
    label: "Answered",
    className:
      "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200",
    sampleCode: "03",
  },
  {
    label: "Marked for review",
    className:
      "border-blue-300 bg-blue-50 text-blue-900 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200",
    sampleCode: "04",
  },
  {
    label: "Answered & marked",
    className: "border-primary/40 bg-primary text-primary-foreground",
    sampleCode: "05",
  },
];

export function HeroSection() {
  return (
    <section className="border-b border-border bg-surface py-12 sm:py-16 lg:py-20">
      <Container>
        <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="space-y-6 lg:col-span-7">
            <Badge variant="primary">
              NCET (4-Year ITEP) · Computer-Based Mock Examinations
            </Badge>

            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-[2.65rem] lg:leading-[1.15]">
              Structured online mock examinations built for serious NCET
              aspirants.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Practice in a timed computer-based test environment with reliable
              answer persistence, server-verified grading, and step-by-step
              explanations—free for initial launch.
            </p>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button variant="primary" size="lg" asChild>
                <Link href="/mock-tests">
                  Explore Mock Tests
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button variant="outline" size="lg" asChild>
                <Link href="#how-it-works">How the Platform Works</Link>
              </Button>
            </div>

            <div className="grid gap-3 pt-2 text-sm text-muted-foreground sm:grid-cols-3">
              <div className="flex items-center gap-2">
                <Clock
                  className="h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>Server-enforced timer</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className="h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>Protected answer keys</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>Detailed explanations</span>
              </div>
            </div>
          </div>

          {/* Factual specification card describing the CBT workspace mechanics */}
          <div className="lg:col-span-5">
            <div className="rounded-lg border border-border bg-background p-6 shadow-[0_1px_2px_0_rgb(15_23_42/0.04)]">
              <div className="flex items-center justify-between border-b border-border pb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                    Exam Workspace Specification
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-foreground">
                    CBT Question Palette States
                  </p>
                </div>
                <span className="rounded border border-border bg-surface px-2.5 py-1 font-mono text-xs font-medium text-muted-foreground">
                  Server Timer
                </span>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                Every timed test tracks five distinct question states and
                persists student responses across page refreshes until manual
                or deadline-triggered submission.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {paletteLegend.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center gap-2.5 rounded-md border border-border/80 bg-surface/60 px-3 py-2"
                  >
                    <span
                      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border font-mono text-xs font-semibold ${item.className}`}
                    >
                      {item.sampleCode}
                    </span>
                    <span className="text-xs font-medium text-foreground">
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-border pt-4 text-xs text-subtle-foreground">
                <span>Architecture: Stage 1 Foundation</span>
                <Link
                  href="/about"
                  className="font-semibold text-primary hover:underline"
                >
                  Read platform details
                </Link>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}

