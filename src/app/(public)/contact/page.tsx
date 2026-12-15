import type { Metadata } from "next";
import { Mail, MessageSquareWarning } from "lucide-react";
import { siteConfig } from "@/config/site";
import { Container } from "@/components/layout/container";
import { StatusNotice } from "@/components/ui/status-notice";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact and support details for the NCET Exam Portal.",
};

export default function ContactPage() {
  return (
    <section className="py-12 sm:py-16">
      <Container className="max-w-3xl space-y-8">
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            Support &amp; Inquiries
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Contact Support
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground">
            Reach out for platform questions, syllabus feedback, or question-bank
            corrections across our published mock tests.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div className="rounded-lg border border-border bg-background p-6">
            <Mail className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-foreground">
              Email Support
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              For general queries and academic feedback:
            </p>
            <a
              href={`mailto:${siteConfig.supportEmail}`}
              className="mt-3 inline-block font-mono text-sm font-medium text-accent underline underline-offset-4"
            >
              {siteConfig.supportEmail}
            </a>
          </div>

          <div className="rounded-lg border border-border bg-background p-6">
            <MessageSquareWarning
              className="h-5 w-5 text-primary"
              aria-hidden="true"
            />
            <h2 className="mt-3 text-base font-semibold text-foreground">
              In-App Support Form
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              Support requests are currently handled via email; write to the
              support address alongside for account, exam, or question feedback.
            </p>
          </div>
        </div>

        <StatusNotice
          title="Temporary Support Address"
          description="The support email shown above is a placeholder domain until final company branding and domain DNS are configured."
        />
      </Container>
    </section>
  );
}

