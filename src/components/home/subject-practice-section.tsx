import Link from "next/link";
import { ArrowUpRight, Layers } from "lucide-react";
import { ncetSubjectGroups } from "@/config/ncet-structure";
import { Badge } from "@/components/ui/badge";
import { Container } from "@/components/layout/container";
import { SectionHeader } from "@/components/layout/section-header";

export function SubjectPracticeSection() {
  return (
    <section
      id="subject-practice"
      className="border-b border-border bg-surface py-14 sm:py-16"
    >
      <Container>
        <SectionHeader
          eyebrow="Subject-Wise Practice"
          title="Organized across core NCET assessment sections"
          description="Subject and topic taxonomies are stored relationally in PostgreSQL, allowing aspirants to target specific subjects while keeping the engine ready for CUET, JEE, and NEET."
        />

        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          {ncetSubjectGroups.map((group) => (
            <div
              key={group.id}
              className="flex flex-col justify-between rounded-lg border border-border bg-background p-6"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold uppercase tracking-wider text-accent">
                    {group.sectionCode}
                  </span>
                  <Layers
                    className="h-4 w-4 text-subtle-foreground"
                    aria-hidden="true"
                  />
                </div>
                <h3 className="mt-2 text-lg font-semibold text-foreground">
                  {group.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {group.description}
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  {group.exampleAreas.map((area) => (
                    <Badge key={area} variant="neutral">
                      {area}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-border pt-4 text-xs">
                <span className="text-subtle-foreground">
                  Subject &amp; topic sets configurable in Admin
                </span>
                <Link
                  href="/mock-tests"
                  className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                >
                  Browse tests
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}

