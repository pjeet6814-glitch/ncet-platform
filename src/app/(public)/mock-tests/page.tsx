import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock, FolderOpen, HelpCircle } from "lucide-react";
import { getPublishedExams } from "@/lib/exams/catalogue";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Container } from "@/components/layout/container";
import { StatusNotice } from "@/components/ui/status-notice";

export const metadata: Metadata = {
  title: "Mock Tests",
  description:
    "Browse published NCET full-length, subject-wise, and chapter-wise mock examinations.",
};

const modeOptions = [
  { label: "All Formats", value: "" },
  { label: "Full-Length", value: "full_length" },
  { label: "Subject-Wise", value: "subject_wise" },
  { label: "Chapter-Wise", value: "chapter_wise" },
];

function formatModeLabel(mode: "full_length" | "subject_wise" | "chapter_wise") {
  if (mode === "full_length") return "Full-Length Mock";
  if (mode === "subject_wise") return "Subject-Wise";
  return "Chapter-Wise";
}

async function MockTestsCatalogue({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const resolved = await searchParams;
  const activeMode = resolved.mode ?? "";
  const { configured, exams, error } = await getPublishedExams({
    mode: activeMode || undefined,
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-2">
        {modeOptions.map((option) => {
          const isSelected = activeMode === option.value;
          const href = option.value
            ? `/mock-tests?mode=${encodeURIComponent(option.value)}`
            : "/mock-tests";
          return (
            <Link
              key={option.label}
              href={href}
              className={`rounded-md border px-3.5 py-2 text-sm font-medium transition-colors ${
                isSelected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:bg-surface hover:text-foreground"
              }`}
            >
              {option.label}
            </Link>
          );
        })}
      </div>

      {!configured ? (
        <StatusNotice
          title="Supabase Environment Not Configured"
          description="Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local and apply the migrations in supabase/migrations/ to load published examinations from PostgreSQL."
        />
      ) : null}

      {error ? (
        <StatusNotice title="Unable to Load Catalogue" description={error} />
      ) : null}

      {configured && !error && exams.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-strong bg-surface p-8 text-center sm:p-12">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-border bg-background text-primary">
            <FolderOpen className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-foreground">
            No mock tests published yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
            {activeMode
              ? "No published examinations match the selected format filter right now."
              : "Published NCET mock tests will appear here as soon as administrators verify questions and publish examinations."}
          </p>
          {activeMode ? (
            <div className="mt-5">
              <Button variant="outline" asChild>
                <Link href="/mock-tests">Show All Formats</Link>
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      {exams.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {exams.map((exam) => (
            <Card key={exam.id} className="flex flex-col justify-between">
              <div>
                <CardHeader>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="primary">{exam.programCode}</Badge>
                    <Badge variant="neutral">
                      {formatModeLabel(exam.mode)}
                    </Badge>
                    {exam.subjectName ? (
                      <Badge variant="outline">{exam.subjectName}</Badge>
                    ) : null}
                  </div>
                  <CardTitle className="mt-2">{exam.title}</CardTitle>
                  {exam.description ? (
                    <CardDescription>{exam.description}</CardDescription>
                  ) : null}
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-3 rounded-md border border-border bg-surface p-3 text-xs">
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      <span>{exam.durationMinutes} mins</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <HelpCircle className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      <span>{exam.totalQuestions} questions</span>
                    </div>
                    <div className="col-span-2 font-mono text-[11px] text-subtle-foreground">
                      Marking: +{exam.positiveMarks} / -{exam.negativeMarks}
                    </div>
                  </div>
                </CardContent>
              </div>
              <CardFooter className="justify-between bg-surface/60">
                <span className="text-xs font-medium text-subtle-foreground">
                  Free access
                </span>
                <Button variant="primary" size="sm" asChild>
                  <Link href={`/mock-tests/${exam.id}`}>
                    View &amp; Start
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default function MockTestsPage({
  searchParams,
}: PageProps<"/mock-tests">) {
  return (
    <section className="py-12 sm:py-16">
      <Container className="space-y-8">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            Examination Catalogue
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            NCET Mock Examinations
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground">
            Browse published full-length mock tests, subject-wise drills, and
            chapter-wise practice examinations loaded directly from PostgreSQL.
          </p>
        </div>

        <Suspense
          fallback={
            <p className="text-sm text-muted-foreground">
              Loading examination catalogue...
            </p>
          }
        >
          <MockTestsCatalogue searchParams={searchParams} />
        </Suspense>
      </Container>
    </section>
  );
}
