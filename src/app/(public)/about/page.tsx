import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { siteConfig } from "@/config/site";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/layout/container";
import { StatusNotice } from "@/components/ui/status-notice";

export const metadata: Metadata = {
  title: "About",
  description:
    "About the NCET online mock examination platform, its architecture, and editorial verification standards.",
};

const principles = [
  {
    title: "Examination Engine First",
    detail:
      "Timed sessions are anchored to server-generated deadlines, with server-side grading and strict attempt ownership checks.",
  },
  {
    title: "Verified Question Pipeline",
    detail:
      "Every question goes through draft, verification, and approval before publication. Official NTA circulars guide structure configuration.",
  },
  {
    title: "Authentic Student Records",
    detail:
      "Dashboards, history, and performance summaries reflect only verified student attempts—never fabricated data or placeholder scores.",
  },
  {
    title: "Built to Scale Beyond NCET",
    detail:
      "While launching with NCET (4-Year ITEP), the relational exam schema supports adding CUET, JEE, and NEET without rebuilding core systems.",
  },
];

export default function AboutPage() {
  return (
    <section className="py-12 sm:py-16">
      <Container className="space-y-10">
        <div className="max-w-3xl space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            About the Platform
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            A dedicated computer-based mock testing platform for NCET aspirants.
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
            {siteConfig.brandName} is being developed to give Indian students
            preparing for the National Common Entrance Test (NCET) a reliable,
            mobile-accessible computer-based test experience with clear post-exam
            explanations.
          </p>
        </div>

        <StatusNotice
          title="Stage 1 Public Foundation"
          description="This application is currently in Stage 1 (public architecture, visual system, and shared layout). Database integration, student authentication, and live mock test delivery are scheduled for Stages 2 and 3."
        />

        <div className="grid gap-6 md:grid-cols-2">
          {principles.map((item) => (
            <div
              key={item.title}
              className="rounded-lg border border-border bg-background p-6"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold text-foreground">
                    {item.title}
                  </h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {item.detail}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-3">
          <Button variant="primary" asChild>
            <Link href="/mock-tests">
              Explore Mock Tests
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/contact">Contact Support</Link>
          </Button>
        </div>
      </Container>
    </section>
  );
}

