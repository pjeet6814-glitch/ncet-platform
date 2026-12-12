import {
  CheckSquare,
  Clock,
  Database,
  FileCheck2,
  Lock,
  Smartphone,
} from "lucide-react";
import { Container } from "@/components/layout/container";
import { SectionHeader } from "@/components/layout/section-header";

const features = [
  {
    icon: Clock,
    title: "Server-Verified Exam Timer",
    description:
      "Each examination attempt receives a server-generated deadline. If time runs out, the server enforces automatic submission.",
  },
  {
    icon: Database,
    title: "Reliable Answer Persistence",
    description:
      "Selected options and review states persist reliably to PostgreSQL so refreshing or losing connectivity does not wipe progress.",
  },
  {
    icon: Lock,
    title: "Protected Answer Keys",
    description:
      "Correct options and explanations remain strictly on the server until an attempt is finalized and submitted.",
  },
  {
    icon: FileCheck2,
    title: "Server-Side Evaluation",
    description:
      "Scoring, negative marking, and duplicate-submission guards execute exclusively on the server using verified attempt ownership.",
  },
  {
    icon: CheckSquare,
    title: "Editorial Question Review",
    description:
      "Questions follow a structured draft, verification, and approval pipeline before appearing in any published examination.",
  },
  {
    icon: Smartphone,
    title: "Mobile-First CBT Layout",
    description:
      "Designed for smartphones as well as desktops, with clear reading typography and accessible navigation controls.",
  },
];

export function PlatformFeaturesSection() {
  return (
    <section id="features" className="border-b border-border py-14 sm:py-16">
      <Container>
        <SectionHeader
          eyebrow="Platform Architecture"
          title="Engineered for exam integrity and clarity"
          description="Every component is built to behave like a dependable computer-based testing system rather than a static quiz widget."
        />

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="rounded-lg border border-border bg-background p-6"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-md border border-border bg-surface text-primary">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-foreground">
                  {feature.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}

