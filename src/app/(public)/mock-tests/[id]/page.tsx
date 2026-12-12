import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Clock, FileCheck2, HelpCircle } from "lucide-react";
import { getCurrentSession } from "@/lib/auth/session";
import { getPublishedExamByIdentifier } from "@/lib/exams/catalogue";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/layout/container";
import { StatusNotice } from "@/components/ui/status-notice";
import { StartExamButton } from "@/components/exams/start-exam-button";

export const metadata: Metadata = {
  title: "Mock Test Details",
  description:
    "Instructions, duration, marking scheme, and attempt start for an NCET mock examination.",
};

const defaultInstructions = [
  "The examination countdown runs against a server-generated deadline.",
  "Your selected answers and review markers are saved as you navigate between questions.",
  "Use Save & Next to record your answer and move forward, or Mark for Review to flag a question.",
  "When the countdown reaches 00:00:00, your attempt is submitted and evaluated automatically on the server.",
];

async function MockTestDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, session] = await Promise.all([params, getCurrentSession()]);
  const { configured, exam, error } = await getPublishedExamByIdentifier(
    id,
    session.user?.id
  );

  if (!configured) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Examination Catalogue Not Connected
        </h1>
        <StatusNotice
          title="Supabase Environment Not Configured"
          description="Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in .env.local and apply the migrations to load and start examinations."
        />
        <Button variant="outline" asChild>
          <Link href="/mock-tests">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Mock Tests
          </Link>
        </Button>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <StatusNotice title="Unable to Load Examination" description={error} />
        <Button variant="outline" asChild>
          <Link href="/mock-tests">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Mock Tests
          </Link>
        </Button>
      </div>
    );
  }

  if (!exam) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Examination Not Found
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          This examination either does not exist or has not been published yet.
        </p>
        <Button variant="outline" asChild>
          <Link href="/mock-tests">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Mock Tests
          </Link>
        </Button>
      </div>
    );
  }

  const instructionsToDisplay =
    exam.instructions.length > 0 ? exam.instructions : defaultInstructions;

  return (
    <div className="space-y-8">
      <div className="space-y-3 border-b border-border pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="primary">{exam.programCode}</Badge>
          <Badge variant="neutral">
            {exam.mode.replace("_", " ").toUpperCase()}
          </Badge>
          {exam.subjectName ? (
            <Badge variant="outline">{exam.subjectName}</Badge>
          ) : null}
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {exam.title}
        </h1>
        {exam.description ? (
          <p className="text-base leading-relaxed text-muted-foreground">
            {exam.description}
          </p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-border bg-surface p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-subtle-foreground">
            <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
            Duration
          </div>
          <p className="mt-1.5 font-mono text-lg font-bold text-foreground">
            {exam.durationMinutes} Minutes
          </p>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-subtle-foreground">
            <HelpCircle className="h-4 w-4 text-primary" aria-hidden="true" />
            Questions
          </div>
          <p className="mt-1.5 font-mono text-lg font-bold text-foreground">
            {exam.assignedQuestionCount > 0
              ? exam.assignedQuestionCount
              : exam.totalQuestions}{" "}
            MCQs
          </p>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-subtle-foreground">
            <FileCheck2 className="h-4 w-4 text-primary" aria-hidden="true" />
            Marking Scheme
          </div>
          <p className="mt-1.5 font-mono text-lg font-bold text-foreground">
            +{exam.positiveMarks} / -{exam.negativeMarks}
          </p>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-background p-6">
        <h2 className="text-base font-semibold text-foreground">
          Examination Instructions
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
          {instructionsToDisplay.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>

      {exam.assignedQuestionCount === 0 ? (
        <StatusNotice
          title="Questions Not Assigned Yet"
          description="This examination is listed in the database, but no verified questions have been assigned to it yet."
        />
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6">
        <Button variant="outline" asChild>
          <Link href="/mock-tests">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Catalogue
          </Link>
        </Button>

        {!session.user ? (
          <Button variant="primary" size="lg" asChild>
            <Link href={`/login?next=${encodeURIComponent(`/mock-tests/${exam.id}`)}`}>
              Sign In to Start Test
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        ) : exam.activeAttemptId ? (
          <Button variant="primary" size="lg" asChild>
            <Link href={`/exam/${exam.activeAttemptId}`}>
              Resume Examination
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        ) : (
          <StartExamButton
            examId={exam.id}
            disabled={exam.assignedQuestionCount === 0}
          />
        )}
      </div>
    </div>
  );
}

export default function MockTestDetailPage({
  params,
}: PageProps<"/mock-tests/[id]">) {
  return (
    <section className="py-12 sm:py-16">
      <Container className="max-w-3xl">
        <Suspense
          fallback={
            <p className="text-sm text-muted-foreground">
              Loading examination details...
            </p>
          }
        >
          <MockTestDetailContent params={params} />
        </Suspense>
      </Container>
    </section>
  );
}
