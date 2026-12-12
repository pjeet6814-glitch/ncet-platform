import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/layout/container";
import { SectionHeader } from "@/components/layout/section-header";

const steps = [
  {
    step: "01",
    title: "Create a Student Account",
    description:
      "Register with verified authentication so every mock test attempt and score record belongs securely to your profile.",
  },
  {
    step: "02",
    title: "Choose a Mock or Subject Test",
    description:
      "Review test duration, question count, positive/negative marking scheme, and instructions before starting an attempt.",
  },
  {
    step: "03",
    title: "Attempt the Timed Examination",
    description:
      "Navigate questions using Save & Next, Mark for Review, and the question palette under a server-tracked deadline.",
  },
  {
    step: "04",
    title: "Analyze Score & Explanations",
    description:
      "Inspect server-graded results, accuracy per subject, and detailed question explanations inside your dashboard.",
  },
];

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="border-b border-border bg-surface py-14 sm:py-16"
    >
      <Container>
        <SectionHeader
          eyebrow="Workflow"
          title="How the examination workflow works"
          description="A straightforward progression from registration to post-exam analysis, with zero fabricated metrics or hidden grading logic."
        />

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((item) => (
            <div
              key={item.step}
              className="flex flex-col justify-between rounded-lg border border-border bg-background p-6"
            >
              <div>
                <span className="font-mono text-sm font-bold text-accent">
                  Step {item.step}
                </span>
                <h3 className="mt-3 text-base font-semibold text-foreground">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {item.description}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-lg border border-border bg-primary p-6 text-primary-foreground sm:flex-row sm:items-center sm:p-8">
          <div className="space-y-1">
            <h3 className="text-lg font-semibold">
              Explore the NCET Mock Test Catalogue
            </h3>
            <p className="text-sm text-primary-foreground/80">
              See the current public catalogue status and roadmap for upcoming
              database-backed mock examinations.
            </p>
          </div>
          <Button
            variant="secondary"
            size="md"
            asChild
            className="shrink-0 bg-background text-primary hover:bg-surface-muted"
          >
            <Link href="/mock-tests">
              Explore Mock Tests
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </Container>
    </section>
  );
}

