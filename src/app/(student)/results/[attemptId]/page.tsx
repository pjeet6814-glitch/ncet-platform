import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAuthenticatedSession } from "@/lib/auth/session";
import { loadAttemptResults } from "@/lib/exams/service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Container } from "@/components/layout/container";
import { StatusNotice } from "@/components/ui/status-notice";
import { ResultsBreakdownClient } from "@/components/results/results-breakdown-client";

export const metadata: Metadata = {
  title: "Examination Results",
  description:
    "Server-verified score summary and detailed question explanations.",
};

async function ResultsLoader({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const [{ attemptId }, session] = await Promise.all([
    params,
    requireAuthenticatedSession("/dashboard"),
  ]);

  if (!session.configured || !session.user) {
    return (
      <StatusNotice
        title="Supabase Environment Not Configured"
        description="Configure .env.local and apply database migrations to view examination results."
      />
    );
  }

  const loaded = await loadAttemptResults({
    attemptId,
    viewerId: session.user.id,
    allowAdmin: session.profile?.role === "admin",
  });

  if (!loaded.ok) {
    return (
      <div className="space-y-6">
        <StatusNotice title="Unable to Load Results" description={loaded.message} />
        <Button variant="outline" asChild>
          <Link href="/dashboard">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Dashboard
          </Link>
        </Button>
      </div>
    );
  }

  if (loaded.data.state === "in_progress") {
    redirect(`/exam/${loaded.data.attemptId}`);
  }

  const { result } = loaded.data;
  const accuracy =
    result.correctCount + result.incorrectCount > 0
      ? Math.round(
          (result.correctCount /
            (result.correctCount + result.incorrectCount)) *
            100
        )
      : null;

  // Group section performance only when questions carry non-empty section labels
  const sectionMap = new Map<
    string,
    { total: number; correct: number; incorrect: number; marks: number }
  >();
  for (const q of result.questions) {
    if (!q.sectionLabel.trim()) continue;
    const prev = sectionMap.get(q.sectionLabel) ?? {
      total: 0,
      correct: 0,
      incorrect: 0,
      marks: 0,
    };
    prev.total += 1;
    if (q.isCorrect === true) prev.correct += 1;
    if (q.isCorrect === false) prev.incorrect += 1;
    prev.marks = Math.round((prev.marks + q.marksAwarded) * 100) / 100;
    sectionMap.set(q.sectionLabel, prev);
  }
  const sectionStats = Array.from(sectionMap.entries());

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-center">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary">{result.programCode}</Badge>
            <Badge variant="neutral">
              {result.status === "auto_submitted"
                ? "Auto-Submitted (Time Expired)"
                : "Submitted"}
            </Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {result.examTitle}
          </h1>
          <p className="text-sm text-muted-foreground">
            {result.submittedAt
              ? `Submitted on ${new Date(result.submittedAt).toLocaleString("en-IN")}`
              : "Finalized on server"}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Button variant="outline" asChild>
            <Link href="/dashboard">Dashboard</Link>
          </Button>
          <Button variant="primary" asChild>
            <Link href="/mock-tests">Browse More Tests</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Final Score</CardDescription>
            <CardTitle className="font-mono text-2xl">
              {result.score} / {result.maxScore}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-subtle-foreground">
            Graded on the server
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Correct</CardDescription>
            <CardTitle className="font-mono text-2xl text-emerald-700 dark:text-emerald-400">
              {result.correctCount}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-subtle-foreground">
            Out of {result.totalQuestions} questions
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Incorrect</CardDescription>
            <CardTitle className="font-mono text-2xl text-red-700 dark:text-red-400">
              {result.incorrectCount}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-subtle-foreground">
            Negative marks applied where configured
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Unanswered</CardDescription>
            <CardTitle className="font-mono text-2xl">
              {result.unansweredCount}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-subtle-foreground">
            Zero marks awarded
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Attempt Accuracy</CardDescription>
            <CardTitle className="font-mono text-2xl">
              {accuracy !== null ? `${accuracy}%` : "N/A"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-subtle-foreground">
            Among answered questions
          </CardContent>
        </Card>
      </div>

      {sectionStats.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Section Breakdown</CardTitle>
            <CardDescription>
              Actual score and accuracy grouped by configured test sections.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-xs uppercase text-subtle-foreground">
                  <tr>
                    <th className="py-2 pr-4 font-semibold">Section</th>
                    <th className="py-2 pr-4 font-semibold">Questions</th>
                    <th className="py-2 pr-4 font-semibold">Correct</th>
                    <th className="py-2 pr-4 font-semibold">Incorrect</th>
                    <th className="py-2 font-semibold">Marks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {sectionStats.map(([label, stat]) => (
                    <tr key={label}>
                      <td className="py-2.5 pr-4 font-medium text-foreground">
                        {label}
                      </td>
                      <td className="py-2.5 pr-4 font-mono">{stat.total}</td>
                      <td className="py-2.5 pr-4 font-mono text-emerald-700 dark:text-emerald-400">
                        {stat.correct}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-red-700 dark:text-red-400">
                        {stat.incorrect}
                      </td>
                      <td className="py-2.5 font-mono font-semibold">
                        {stat.marks}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <ResultsBreakdownClient questions={result.questions} />
    </div>
  );
}

export default function ResultsPage({
  params,
}: PageProps<"/results/[attemptId]">) {
  return (
    <section className="py-10 sm:py-12">
      <Container>
        <Suspense
          fallback={
            <p className="text-sm text-muted-foreground">
              Loading examination results...
            </p>
          }
        >
          <ResultsLoader params={params} />
        </Suspense>
      </Container>
    </section>
  );
}
